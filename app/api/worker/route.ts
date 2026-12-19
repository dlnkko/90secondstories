import { after, NextResponse } from "next/server";
import { isInternal } from "@/lib/internal";
import { advanceOpenOrders } from "@/lib/stories";

export const runtime = "nodejs";
export const maxDuration = 800;

// Runs every minute and carries on any film whose last run ended.
export async function GET(request: Request) {
  if (!isInternal(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { count, work } = await advanceOpenOrders();
  after(work);
  return NextResponse.json({ ok: true, open: count });
}
