import { randomUUID } from "node:crypto";
import { r2Ready, uploadToR2 } from "./r2";
import { uploadToRevana } from "./revana-files";

// GPT Image 2.6 Sunburst on fal, low quality: about $0.025 a picture from words, $0.034 from a photo, and 12 seconds.
const MODEL = "openai/gpt-image-2.6/sunburst";
const TIMEOUT_MS = 60_000;
const MAX_INPUTS = 14;

function falKey() {
  return (process.env.FAL_KEY || "").trim();
}

export function falImagesReady() {
  return Boolean(falKey());
}

export function falImageSize(aspectRatio?: string, resolution?: string) {
  const large = resolution !== "1K";
  if (aspectRatio === "1:1") return large ? { width: 2048, height: 2048 } : { width: 1024, height: 1024 };
  const [long, short] = large ? [2048, 1152] : [1280, 720];
  return aspectRatio === "9:16" ? { width: short, height: long } : { width: long, height: short };
}

async function readImage(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Couldn't read a picture (${response.status}).`);
  const mime = (response.headers.get("content-type") || "").split(";")[0].trim();
  return { mime: mime.startsWith("image/") ? mime : "image/jpeg", buffer: Buffer.from(await response.arrayBuffer()) };
}

type FalReply = { images?: Array<{ url?: string }>; detail?: unknown };

// Draws one picture and returns a public link to it, so the video model can use it as a reference.
export async function generateFalImage(options: {
  prompt: string;
  aspectRatio?: string;
  resolution?: "1K" | "2K" | "4K";
  inputUrls?: string[];
  abortSignal?: AbortSignal;
}) {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const signal = options.abortSignal ? AbortSignal.any([options.abortSignal, timeout]) : timeout;
  const photos = await Promise.all(
    (options.inputUrls || []).filter(Boolean).slice(0, MAX_INPUTS).map(async (url) => {
      const { mime, buffer } = await readImage(url, signal);
      return `data:${mime};base64,${buffer.toString("base64")}`;
    }),
  );
  const response = await fetch(`https://fal.run/${MODEL}/${photos.length ? "edit" : "text-to-image"}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Key ${falKey()}` },
    signal,
    body: JSON.stringify({
      prompt: options.prompt.slice(0, 30000),
      image_size: falImageSize(options.aspectRatio, options.resolution),
      quality: "low",
      reasoning_effort: "low",
      num_images: 1,
      output_format: "jpeg",
      ...(photos.length ? { image_urls: photos } : {}),
    }),
  });
  const json = (await response.json().catch(() => ({}))) as FalReply;
  const url = json.images?.[0]?.url;
  if (!response.ok || !url) throw new Error(`fal returned ${response.status}: ${JSON.stringify(json.detail || "no image").slice(0, 200)}`);
  const { mime, buffer } = await readImage(url, signal);
  const name = `look-${randomUUID()}.${mime.includes("png") ? "png" : "jpg"}`;
  return r2Ready() ? uploadToR2(`images/${name}`, buffer, mime) : uploadToRevana(buffer, name, mime);
}
