import { randomUUID } from "node:crypto";
import { getSecrets } from "./config";
import { CANONICAL_ORIGIN } from "./site";
import { abortableDelay, isAbortError, throwIfAborted } from "./abort";
import { mimeFromName, readPublicFile } from "./assets";
import { generateGoogleImage, googleImagesReady } from "./google-image";
import { uploadToRevana } from "./revana-files";
import { currentVideoAccount, videoProvider, withVideoAccount } from "./video-account";

export function withUserKieKey<T>(apiKey: string, run: () => Promise<T>) {
  return withVideoAccount({ provider: "kie", apiKey }, run);
}

const OPENROUTER_BASE = "https://openrouter.ai/api/v1";
const KIE_BASE = "https://api.kie.ai";
const REVANA_BASE = "https://api.revana.si/v1";
const KIE_TASK_PREFIX = "kie:";
// Every film is made with HappyWan (Alibaba Wan 4), not HappyWan Prime: up to 45 seconds a take.
const REVANA_MODEL = "happywan";
const HAPPYWAN_LIMITS = { seconds: 45, images: 50, videos: 10, audios: 10, prompt: 20000 };
const HAPPYWAN_USD_PER_SECOND = 0.05;
const REVANA_TASK_PREFIX = "revana:";
type OpenRouterJob = {
  id?: string;
  polling_url?: string;
  status?: string;
  unsigned_urls?: string[];
  error?: string | { message?: string };
};

function openrouterHeaders(json = true) {
  const { openrouterApiKey } = getSecrets();
  if (!openrouterApiKey) {
    throw new Error("OPENROUTER_API_KEY is missing.");
  }
  return {
    Authorization: `Bearer ${openrouterApiKey}`,
    "HTTP-Referer": CANONICAL_ORIGIN,
    "X-Title": "90 Second Stories",
    ...(json ? { "Content-Type": "application/json" } : {}),
  };
}

function jobError(job: OpenRouterJob, fallback: string) {
  if (!job.error) return fallback;
  if (typeof job.error === "string") return job.error;
  return job.error.message || fallback;
}

function contentUrl(job: OpenRouterJob) {
  if (job.unsigned_urls?.[0]) return job.unsigned_urls[0];
  if (job.id) return `${OPENROUTER_BASE}/videos/${job.id}/content?index=0`;
  return "";
}

function isFinished(status?: string) {
  return /^(completed|succeeded|success)$/i.test(status || "");
}

function isFailed(status?: string) {
  return /^(failed|cancelled|canceled|expired)$/i.test(status || "");
}

type KieRecord = {
  code?: number;
  msg?: string;
  data?: {
    taskId?: string;
    state?: string;
    resultJson?: string;
    failMsg?: string | null;
    response?: { resultUrls?: string[] };
  };
};

function kieHeaders() {
  const account = currentVideoAccount();
  const own = account?.provider === "kie" ? account.apiKey.trim() : "";
  const fallback = process.env.NODE_ENV === "development" && videoProvider() !== "revana" ? getSecrets().kieApiKey : "";
  const kieApiKey = own || fallback;
  if (!kieApiKey) throw new Error("Add your KIE API key. Video runs on your KIE account.");
  return {
    Authorization: `Bearer ${kieApiKey}`,
    "Content-Type": "application/json",
  };
}

function revanaHeaders() {
  const account = currentVideoAccount();
  const apiKey = account?.provider === "revana" ? account.apiKey.trim() : "";
  if (!apiKey) throw new Error("Add your Revana API key. Video runs on your Revana account.");
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
}

function isKieTask(taskId: string) {
  return taskId.startsWith(KIE_TASK_PREFIX);
}

function isRevanaTask(taskId: string) {
  return taskId.startsWith(REVANA_TASK_PREFIX);
}

function rawRevanaTask(taskId: string) {
  return taskId.slice(REVANA_TASK_PREFIX.length);
}

function rawKieTask(taskId: string) {
  return taskId.slice(KIE_TASK_PREFIX.length);
}

function kieResultUrl(job: { resultJson?: string; response?: { resultUrls?: string[] } }) {
  const direct = job.response?.resultUrls?.find((url) => /^https?:\/\//i.test(url));
  if (direct) return direct;
  if (!job.resultJson) return "";
  try {
    const parsed = JSON.parse(job.resultJson) as { resultUrls?: string[] };
    return parsed.resultUrls?.find((url) => /^https?:\/\//i.test(url)) || "";
  } catch {
    return "";
  }
}

async function readKieTask(taskId: string, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(STATUS_TIMEOUT_MS);
  const response = await fetch(`${KIE_BASE}/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(rawKieTask(taskId))}`, {
    headers: kieHeaders(),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  const json = (await response.json().catch(() => ({}))) as KieRecord;
  if (response.status === 404 || json.code === 404) return { state: "waiting" };
  if (!response.ok || (json.code && json.code !== 200)) {
    throw new Error(json.msg || `KIE video status failed (${response.status || json.code})`);
  }
  return json.data || { state: "waiting" };
}

const STATUS_TIMEOUT_MS = 20_000;
const SUBMIT_TIMEOUT_MS = 120_000;

async function readVideoJob(taskId: string, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(STATUS_TIMEOUT_MS);
  const response = await fetch(`${OPENROUTER_BASE}/videos/${encodeURIComponent(taskId)}`, {
    headers: openrouterHeaders(),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  const json = (await response.json().catch(() => ({}))) as OpenRouterJob & { error?: { message?: string } | string };
  if (!response.ok) {
    const message = jobError(json, `OpenRouter video status failed (${response.status})`);
    if (response.status === 404) return { status: "pending" as const };
    throw new Error(message);
  }
  return json;
}

type RevanaGen = {
  id?: string;
  status?: string;
  error?: string | { message?: string };
  message?: string;
};

function revanaMessage(body: RevanaGen, fallback: string) {
  if (typeof body.error === "string" && body.error) return body.error;
  if (body.error && typeof body.error === "object" && body.error.message) return body.error.message;
  return body.message || fallback;
}

function revanaContentUrl(id: string) {
  return `${REVANA_BASE}/generations/${encodeURIComponent(id)}/content`;
}

async function readRevanaTask(taskId: string, signal?: AbortSignal): Promise<RevanaGen> {
  const timeout = AbortSignal.timeout(STATUS_TIMEOUT_MS);
  const response = await fetch(`${REVANA_BASE}/generations/${encodeURIComponent(rawRevanaTask(taskId))}`, {
    headers: { Authorization: revanaHeaders().Authorization },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (response.status === 429 || response.status >= 500 || response.status === 404) return { status: "pending" };
  const json = (await response.json().catch(() => ({}))) as RevanaGen;
  if (!response.ok) throw new Error(revanaMessage(json, `Revana video status failed (${response.status})`));
  return json;
}

export async function peekKieTask(taskId: string): Promise<{ status: "success"; url: string } | { status: "fail"; error: string } | { status: "pending" }> {
  if (isRevanaTask(taskId)) {
    try {
      const job = await readRevanaTask(taskId);
      if (isFinished(job.status)) return { status: "success", url: revanaContentUrl(job.id || rawRevanaTask(taskId)) };
      if (isFailed(job.status)) return { status: "fail", error: revanaMessage(job, "Video generation failed.") };
      return { status: "pending" };
    } catch (error) {
      console.warn("revana status check failed", taskId, error instanceof Error ? error.message : error);
      return { status: "pending" };
    }
  }
  if (isKieTask(taskId)) {
    try {
      const job = await readKieTask(taskId);
      if (job.state === "success") {
        const url = kieResultUrl(job);
        if (!url) {
          console.warn("kie job finished without a url", taskId);
          return { status: "pending" };
        }
        return { status: "success", url };
      }
      if (job.state === "fail") return { status: "fail", error: job.failMsg || "Video generation failed." };
      return { status: "pending" };
    } catch (error) {
      console.warn("kie status check failed", taskId, error instanceof Error ? error.message : error);
      return { status: "pending" };
    }
  }
  try {
    const job = await readVideoJob(taskId);
    if (isFinished(job.status)) {
      const raw = contentUrl(job);
      if (!raw) {
        console.warn("openrouter job finished without a url", taskId);
        return { status: "pending" };
      }
      return { status: "success", url: raw };
    }
    if (isFailed(job.status)) {
      return { status: "fail", error: jobError(job, "Video generation failed.") };
    }
    return { status: "pending" };
  } catch (error) {
    console.warn("openrouter status check failed", taskId, error instanceof Error ? error.message : error);
    return { status: "pending" };
  }
}

export async function waitForTask(taskId: string, signal?: AbortSignal, kind: "image" | "video" = "image") {
  if (isRevanaTask(taskId)) return waitForRevanaTask(taskId, signal);
  if (isKieTask(taskId)) return waitForKieTask(taskId, signal, kind);
  const started = Date.now();
  let delay = 4000;
  const limit = kind === "video" ? 15 * 60 * 1000 : 8 * 60 * 1000;
  let emptySuccess = 0;
  while (Date.now() - started < limit) {
    throwIfAborted(signal);
    try {
      const job = await readVideoJob(taskId, signal);
      if (isFinished(job.status)) {
        const raw = contentUrl(job);
        if (raw) return raw;
        emptySuccess += 1;
        if (emptySuccess > 8) throw new Error(`OpenRouter finished without a ${kind} URL.`);
      } else if (isFailed(job.status)) {
        throw new Error(jobError(job, `${kind} generation failed.`));
      }
    } catch (error) {
      if (isAbortError(error)) throw error;
      if (error instanceof Error && /generation failed|without a |empty video|Couldn't download/i.test(error.message)) {
        throw error;
      }
    }
    await abortableDelay(delay, signal);
    delay = Math.min(delay + 2000, kind === "video" ? 15000 : 8000);
  }
  throw new Error(kind === "video" ? "Timed out waiting for HappyWan." : "Timed out waiting for the image.");
}

async function waitForKieTask(taskId: string, signal?: AbortSignal, kind: "image" | "video" = "video") {
  const started = Date.now();
  let delay = 4000;
  const limit = kind === "video" ? 15 * 60 * 1000 : 8 * 60 * 1000;
  let emptySuccess = 0;
  while (Date.now() - started < limit) {
    throwIfAborted(signal);
    try {
      const job = await readKieTask(taskId, signal);
      if (job.state === "success") {
        const url = kieResultUrl(job);
        if (url) return url;
        emptySuccess += 1;
        if (emptySuccess > 8) throw new Error(`KIE finished without a ${kind} URL.`);
      } else if (job.state === "fail") {
        throw new Error(job.failMsg || `${kind} generation failed.`);
      }
    } catch (error) {
      if (isAbortError(error)) throw error;
      if (error instanceof Error && /generation failed|without a /i.test(error.message)) throw error;
    }
    await abortableDelay(delay, signal);
    delay = Math.min(delay + 2000, kind === "video" ? 15000 : 8000);
  }
  throw new Error(kind === "video" ? "Timed out waiting for HappyWan." : "Timed out waiting for the image.");
}

export async function uploadKieFile(publicPath: string, signal?: AbortSignal) {
  throwIfAborted(signal);
  if (/^https?:\/\//i.test(publicPath)) return publicPath;
  const name = publicPath.split("/").pop() || "asset.bin";
  return uploadToRevana(await readPublicFile(publicPath), name, mimeFromName(name));
}

// Nano Banana 3 draws every character, from a photo or from words alone.
const IMAGE_MODEL = "nano-banana-3";
const IMAGE_MAX_INPUTS = 14;
const IMAGE_MAX_USD = 0.1;

export async function generateImage(options: {
  prompt: string;
  aspectRatio?: string;
  resolution?: "1K" | "2K" | "4K";
  inputUrls?: string[];
  abortSignal?: AbortSignal;
}) {
  if (googleImagesReady()) {
    try {
      return await generateGoogleImage(options);
    } catch (error) {
      if (isAbortError(error) && options.abortSignal?.aborted) throw error;
      // Revana runs the same model, slower, so a Google failure still gets its picture.
      console.error("google image failed, using Revana", error instanceof Error ? error.message : error);
    }
  }
  return generateRevanaImage(options);
}

async function generateRevanaImage(options: Parameters<typeof generateImage>[0]) {
  const input: Record<string, unknown> = {
    prompt: options.prompt.slice(0, 30000),
    resolution: options.resolution || "2K",
    aspect_ratio: options.aspectRatio === "9:16" || options.aspectRatio === "1:1" ? options.aspectRatio : "16:9",
  };
  const photos = (options.inputUrls || []).filter(Boolean).slice(0, IMAGE_MAX_INPUTS);
  if (photos.length) input.image_urls = photos;
  const id = await createRevanaGeneration({ model: IMAGE_MODEL, input, max_cost_usd: IMAGE_MAX_USD }, options.abortSignal);
  return waitForRevanaTask(`${REVANA_TASK_PREFIX}${id}`, options.abortSignal, "image");
}

type SeedanceRequest = {
  prompt: string;
  duration?: number;
  aspectRatio?: "16:9" | "9:16" | "1:1" | "adaptive";
  referenceImageUrls?: string[];
  referenceVideoUrls?: string[];
  referenceAudioUrls?: string[];
  generateAudio?: boolean;
  resolution?: "480p" | "720p" | "1080p";
  model?: "bytedance/seedance-2.5" | "bytedance/seedance-2.0-fast";
  provider?: "openrouter" | "kie";
  seed?: number;
  abortSignal?: AbortSignal;
  existingTaskId?: string;
  onTaskCreated?: (taskId: string) => void | Promise<void>;
};

async function waitForRevanaTask(taskId: string, signal?: AbortSignal, kind: "image" | "video" = "video") {
  const started = Date.now();
  let delay = kind === "image" ? 2000 : 4000;
  const limit = kind === "image" ? 4 * 60 * 1000 : 20 * 60 * 1000;
  while (Date.now() - started < limit) {
    throwIfAborted(signal);
    try {
      const job = await readRevanaTask(taskId, signal);
      if (isFinished(job.status)) return revanaContentUrl(job.id || rawRevanaTask(taskId));
      if (isFailed(job.status)) throw new Error(`${kind} generation failed. ${revanaMessage(job, "")}`.trim());
    } catch (error) {
      if (isAbortError(error)) throw error;
      if (error instanceof Error && /generation failed/i.test(error.message)) throw error;
    }
    await abortableDelay(delay, signal);
    delay = Math.min(delay + 2000, 15000);
  }
  throw new Error(`Timed out waiting for the ${kind}.`);
}

async function createRevanaGeneration(request: Record<string, unknown>, abortSignal?: AbortSignal) {
  const body = JSON.stringify(request);
  const idempotency = randomUUID();
  let response: Response | null = null;
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    throwIfAborted(abortSignal);
    const timeout = AbortSignal.timeout(SUBMIT_TIMEOUT_MS);
    const signal = abortSignal ? AbortSignal.any([abortSignal, timeout]) : timeout;
    try {
      response = await fetch(`${REVANA_BASE}/generations`, {
        method: "POST",
        headers: { ...revanaHeaders(), "Idempotency-Key": idempotency },
        body,
        signal,
      });
    } catch (error) {
      if (isAbortError(error)) throw error;
      response = null;
    }
    if (response && response.status !== 429 && response.status < 500) break;
    if (attempt === 5) throw new Error("Revana did not accept the request. Try again.");
    await abortableDelay(attempt * 5000, abortSignal);
  }
  const json = (await response!.json().catch(() => ({}))) as RevanaGen;
  const created = json.id?.trim() || "";
  if (!response!.ok || !created) throw new Error(revanaMessage(json, `Revana create failed (${response!.status})`));
  return created;
}

async function submitRevanaHappyWan(options: SeedanceRequest) {
  const existing = options.existingTaskId?.trim() || "";
  if (existing && existing !== "pending" && isRevanaTask(existing)) return existing;
  throwIfAborted(options.abortSignal);
  const duration = Math.min(HAPPYWAN_LIMITS.seconds, Math.max(4, Math.round(options.duration && options.duration > 0 ? options.duration : 8)));
  const aspectRatio =
    options.aspectRatio === "adaptive" ? "adaptive" : options.aspectRatio === "9:16" ? "9:16" : options.aspectRatio === "1:1" ? "1:1" : "16:9";
  const images = (options.referenceImageUrls || []).filter(Boolean).slice(0, HAPPYWAN_LIMITS.images);
  const videos = (options.referenceVideoUrls || []).filter(Boolean).slice(0, HAPPYWAN_LIMITS.videos);
  const audios = (options.referenceAudioUrls || []).filter(Boolean).slice(0, HAPPYWAN_LIMITS.audios);
  // HappyWan names its references Image1, Video1, Audio1, without the @ Seedance uses.
  const prompt = options.prompt
    .replace(/@(Image|Video|Audio)(\d+)/g, "$1$2")
    .replace(/,?\s*the same moment played again if it was under 3 seconds\.?/gi, "")
    .replace(/[^\S\n]{2,}/g, " ");
  if (prompt.length > HAPPYWAN_LIMITS.prompt) console.warn("prompt cut to fit HappyWan", prompt.length);
  const input: Record<string, unknown> = {
    prompt: prompt.slice(0, HAPPYWAN_LIMITS.prompt),
    resolution: "480p",
    duration,
    aspect_ratio: aspectRatio,
    audio: audios.length ? options.generateAudio === true : options.generateAudio !== false,
  };
  if (images.length) input.image_urls = images;
  if (videos.length) input.video_urls = videos;
  if (audios.length) input.audio_urls = audios;
  // Reference clips may be billed as seconds too, 45 of them at most.
  const listed = (duration + (videos.length ? 45 : 0)) * HAPPYWAN_USD_PER_SECOND;
  const maxCost = Math.max(0.5, Number((listed * 1.2).toFixed(2)));
  const created = await createRevanaGeneration({ model: REVANA_MODEL, input, max_cost_usd: maxCost }, options.abortSignal);
  const taskId = `${REVANA_TASK_PREFIX}${created}`;
  await options.onTaskCreated?.(taskId);
  return taskId;
}

export async function submitSeedance25ReferenceVideo(options: SeedanceRequest) {
  const existing = options.existingTaskId?.trim() || "";
  if (existing && existing !== "pending" && (isRevanaTask(existing) || !isKieTask(existing))) return existing;
  if (videoProvider() === "revana") return submitRevanaHappyWan(options);
  throw new Error("HappyWan runs on Revana here. Set VIDEO_PROVIDER to revana.");
}

export async function generateSeedance25ReferenceVideo(options: SeedanceRequest) {
  const taskId = await submitSeedance25ReferenceVideo(options);
  return waitForTask(taskId, undefined, "video");
}
