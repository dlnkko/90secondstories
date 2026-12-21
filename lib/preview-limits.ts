import { createHash } from "node:crypto";
import { createClient, databaseReady } from "./supabase/server";

// Each free preview costs about $0.40 in text and pictures, so visitors and the whole site have a daily cap.
export const PREVIEWS_PER_VISITOR = 3;
export const PREVIEWS_PER_DAY = 150;
const DAY_MS = 24 * 60 * 60 * 1000;

// Only a salted hash of the address is kept.
export function visitorKey(request: Request) {
  const address =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(`${process.env.CRON_SECRET || ""}:${address}`).digest("hex").slice(0, 32);
}

export async function previewLimitMessage(key: string) {
  if (!databaseReady()) return "";
  const supabase = await createClient();
  const since = new Date(Date.now() - DAY_MS).toISOString();
  const count = async (visitor?: string) => {
    let query = supabase.from("projects").select("id", { count: "exact", head: true }).gte("created_at", since);
    if (visitor) query = query.eq("payload->>visitorKey", visitor);
    const { count: found, error } = await query;
    if (error) throw new Error(error.message);
    return found || 0;
  };
  const [mine, all] = await Promise.all([count(key), count()]);
  if (mine >= PREVIEWS_PER_VISITOR) return "You've already made 3 previews today. Open one of them from its link, or come back tomorrow.";
  if (all >= PREVIEWS_PER_DAY) return "We're at capacity for today. Please come back tomorrow.";
  return "";
}
