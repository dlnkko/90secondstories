import { after, NextResponse } from "next/server";
import { getOrder, updateOrder } from "@/lib/orders";
import { isStoryId } from "@/lib/story-id";
import { advanceOrder } from "@/lib/stories";

export const runtime = "nodejs";
export const maxDuration = 800;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { email?: unknown };
  const email = String(body.email || "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 422 });
  }
  const order = isStoryId(id) ? await getOrder(id) : null;
  if (!order) return NextResponse.json({ error: "Story not found." }, { status: 404 });
  if (order.emailed_at) return NextResponse.json({ error: "We already emailed this story." }, { status: 409 });
  await updateOrder(id, { email });
  // The film may already be finished. If so, the email goes out now.
  after(() => advanceOrder(id));
  return NextResponse.json({ ok: true });
}
