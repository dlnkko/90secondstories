import { after, NextResponse } from "next/server";
import { recordPayment } from "@/lib/orders";
import { isStoryId } from "@/lib/story-id";
import { advanceOrder } from "@/lib/stories";
import { paidStory, readWhopEvent } from "@/lib/whop";

export const runtime = "nodejs";
export const maxDuration = 800;

export async function POST(request: Request) {
  const payload = await request.text();
  let event: ReturnType<typeof readWhopEvent>;
  try {
    event = readWhopEvent(payload, request.headers);
  } catch {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }
  const paid = paidStory(event);
  if (paid && isStoryId(paid.storyId)) {
    // A database error answers 500 here, so Whop delivers the payment again.
    await recordPayment(paid.storyId, paid.paymentId);
    after(() => advanceOrder(paid.storyId));
  }
  return NextResponse.json({ received: true });
}
