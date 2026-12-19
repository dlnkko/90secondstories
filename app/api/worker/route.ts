import { existsSync } from "node:fs";
import ffmpegPath from "ffmpeg-static";
import { after, NextResponse } from "next/server";
import { isInternal } from "@/lib/internal";
import { advanceOpenWork } from "@/lib/stories";

export const runtime = "nodejs";
export const maxDuration = 300;

// The database calls this every minute while something is unfinished.
export async function GET(request: Request) {
  if (!isInternal(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { count, work } = await advanceOpenWork();
  after(work);
  return NextResponse.json({ ok: true, open: count, ffmpeg: Boolean(ffmpegPath && existsSync(ffmpegPath)) });
}
