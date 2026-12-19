import { after, NextResponse } from "next/server";
import { isInternal } from "@/lib/internal";
import { isStoryId } from "@/lib/story-id";
import { advanceOrder, retryStory } from "@/lib/stories";

export const runtime = "nodejs";
export const maxDuration = 800;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!isInternal(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  if (!isStoryId(id) || !(await retryStory(id))) return NextResponse.json({ error: "Nothing to retry." }, { status: 409 });
  after(() => advanceOrder(id));
  return NextResponse.json({ ok: true });
}
