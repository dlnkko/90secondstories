import { NextResponse } from "next/server";
import { saveCheckout } from "@/lib/checkouts";
import { nowIso } from "@/lib/ids";
import { isStoryId } from "@/lib/story-id";

export const runtime = "nodejs";

// No more offers. Only a POST does it, because mail programs open every link in an email to check it.
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!isStoryId(id)) return NextResponse.json({ error: "Story not found." }, { status: 404 });
  await saveCheckout(id, { stopped_at: nowIso() });
  // The mail program's own unsubscribe button expects a plain answer, not another page.
  if ((await request.text()).includes("One-Click")) return new NextResponse(null, { status: 200 });
  return NextResponse.redirect(new URL(`/story/${id}/stop?done=1`, request.url), 303);
}
