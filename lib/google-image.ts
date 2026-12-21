import { randomUUID } from "node:crypto";
import { getSecrets } from "./config";
import { r2Ready, uploadToR2 } from "./r2";
import { uploadToRevana } from "./revana-files";

// The same Nano Banana 3, straight from Google: about 10 seconds a picture instead of about 40 through Revana.
const MODEL = "gemini-nano-banana-3";
const TIMEOUT_MS = 90_000;
const MAX_INPUTS = 14;

export function googleImagesReady() {
  return Boolean(getSecrets().geminiApiKey);
}

async function inlinePhoto(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Couldn't read an input photo (${response.status}).`);
  const mime = (response.headers.get("content-type") || "image/png").split(";")[0].trim();
  return { inlineData: { mimeType: mime.startsWith("image/") ? mime : "image/png", data: Buffer.from(await response.arrayBuffer()).toString("base64") } };
}

type GoogleReply = {
  error?: { message?: string };
  promptFeedback?: { blockReason?: string };
  candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }> } }>;
};

// Draws one picture and returns a public link to it, so the video model can use it as a reference.
export async function generateGoogleImage(options: {
  prompt: string;
  aspectRatio?: string;
  resolution?: "1K" | "2K" | "4K";
  inputUrls?: string[];
  abortSignal?: AbortSignal;
}) {
  const key = getSecrets().geminiApiKey;
  if (!key) throw new Error("GEMINI_API_KEY is missing.");
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const signal = options.abortSignal ? AbortSignal.any([options.abortSignal, timeout]) : timeout;
  const photos = await Promise.all((options.inputUrls || []).filter(Boolean).slice(0, MAX_INPUTS).map((url) => inlinePhoto(url, signal)));
  const aspectRatio = options.aspectRatio === "9:16" || options.aspectRatio === "1:1" ? options.aspectRatio : "16:9";
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    signal,
    body: JSON.stringify({
      contents: [{ role: "user", parts: [...photos, { text: options.prompt.slice(0, 30000) }] }],
      generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio, imageSize: options.resolution || "2K" } },
    }),
  });
  const json = (await response.json().catch(() => ({}))) as GoogleReply;
  if (!response.ok) throw new Error(json.error?.message?.slice(0, 200) || `Google image returned ${response.status}.`);
  const part = json.candidates?.[0]?.content?.parts?.find((item) => item.inlineData?.data);
  if (!part?.inlineData?.data) {
    const reason = json.promptFeedback?.blockReason || json.candidates?.[0]?.finishReason || "no image";
    throw new Error(`Google returned no image (${reason}).`);
  }
  const mime = part.inlineData.mimeType || "image/png";
  const buffer = Buffer.from(part.inlineData.data, "base64");
  const name = `look-${randomUUID()}.${mime.includes("jpeg") ? "jpg" : "png"}`;
  return r2Ready() ? uploadToR2(`images/${name}`, buffer, mime) : uploadToRevana(buffer, name, mime);
}
