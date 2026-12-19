import type { VideoAccount } from "./video-account";

// In the studio every member renders on their own key. Here every film renders on ours.
export async function videoAccountForUser(ownerId: string): Promise<VideoAccount | null> {
  void ownerId;
  const apiKey = (process.env.VIDEO_API_KEY || "").trim();
  if (!apiKey) return null;
  return { provider: process.env.VIDEO_PROVIDER === "kie" ? "kie" : "revana", apiKey };
}
