import { NextResponse } from "next/server";
import { getOffer, openCheckout, saveCheckout } from "@/lib/checkouts";
import { readEmail } from "@/lib/email";
import { nowIso } from "@/lib/ids";
import { getOrder } from "@/lib/orders";
import { filmPrice } from "@/lib/price";
import { getProject } from "@/lib/store";
import { isStoryId } from "@/lib/story-id";
import { previewReady } from "@/lib/stories";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const project = isStoryId(id) ? await getProject(id) : null;
  if (!project) return NextResponse.json({ error: "Story not found." }, { status: 404 });
  if (await getOrder(id)) return NextResponse.json({ error: "This story is already paid." }, { status: 409 });
  if (!previewReady(project)) return NextResponse.json({ error: "Your preview isn't ready yet." }, { status: 409 });
  const answers = (await request.json().catch(() => ({}))) as { email?: unknown; noOffers?: unknown };
  const email = readEmail(answers.email);
  if (!email) return NextResponse.json({ error: "Enter a valid email address." }, { status: 422 });
  try {
    const price = (await getOffer(id)) || filmPrice(project.mainPeople?.length);
    // Saved before the customer pays, so the webhook knows where the film goes.
    project.buyerEmail = email;
    const url = await openCheckout(project, price);
    // Remembered so they can get an offer if they don't pay. It must never stop them from paying.
    await saveCheckout(id, { email, opened_at: nowIso(), ...(answers.noOffers === true ? { stopped_at: nowIso() } : {}) }).catch((error) =>
      console.error("checkout not remembered", id, error instanceof Error ? error.message : error),
    );
    return NextResponse.json({ url });
  } catch (error) {
    console.error("checkout", id, error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Checkout isn't available right now. Please try again." }, { status: 502 });
  }
}
