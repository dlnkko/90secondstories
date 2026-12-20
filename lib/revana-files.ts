import { currentVideoAccount } from "./video-account";

// Revana hosts a file for free behind a link that needs no key and lasts 14 days: long enough to make a film.
export async function uploadToRevana(buffer: Buffer, filename: string, contentType: string) {
  const apiKey = currentVideoAccount()?.apiKey;
  if (!apiKey) throw new Error("VIDEO_API_KEY is missing.");
  const response = await fetch("https://api.revana.si/v1/uploads", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ content_type: contentType, bytes: buffer.byteLength, filename }),
    signal: AbortSignal.timeout(30_000),
  });
  const link = (await response.json().catch(() => ({}))) as {
    url?: string;
    upload_url?: string;
    upload_headers?: Record<string, string>;
    error?: { message?: string };
  };
  if (!response.ok || !link.url || !link.upload_url) throw new Error(link.error?.message || `Revana upload failed (${response.status})`);
  const sent = await fetch(link.upload_url, {
    method: "PUT",
    headers: link.upload_headers,
    body: new Uint8Array(buffer),
    signal: AbortSignal.timeout(90_000),
  });
  if (!sent.ok) throw new Error(`Revana upload of ${filename} failed (${sent.status})`);
  return link.url;
}
