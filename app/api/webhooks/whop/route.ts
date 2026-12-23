import { after, NextResponse } from "next/server";
import { alertOwner } from "@/lib/email";
import { recordPayment } from "@/lib/orders";
import { getProject } from "@/lib/store";
import { isStoryId } from "@/lib/story-id";
import { advanceOrder, announceStart } from "@/lib/stories";
import { planPaysFor, readWhopEvent, storyPayment } from "@/lib/whop";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: Request) {
  const payload = await request.text();
  let event: ReturnType<typeof readWhopEvent>;
  try {
    event = readWhopEvent(payload, request.headers);
  } catch {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }
  const paid = storyPayment(event);
  const story = paid && isStoryId(paid.storyId) ? await getProject(paid.storyId) : null;
  if (paid && story && planPaysFor(paid.plan, story)) {
    // A database error answers 500 here, so Whop delivers the payment again.
    await recordPayment(paid.storyId, paid.paymentId, story.buyerEmail || null);
    after(() => Promise.all([announceStart(paid.storyId), advanceOrder(paid.storyId)]));
  } else if (paid) {
    // Someone paid for a story and it can't start on its own, so a person has to look.
    console.error("payment not matched", paid.storyId, paid.plan);
    after(() => alertOwner(paid.storyId, `Payment ${paid.paymentId} used plan ${paid.plan}, which is not the one opened for this story.`));
  }
  return NextResponse.json({ received: true });
}
