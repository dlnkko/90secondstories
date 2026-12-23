import { NextResponse } from "next/server";
import { readEmail } from "@/lib/email";
import { getOrder } from "@/lib/orders";
import { filmPrice } from "@/lib/price";
import { getProject, saveProject } from "@/lib/store";
import { isStoryId } from "@/lib/story-id";
import { previewReady } from "@/lib/stories";
import { storyCheckout } from "@/lib/whop";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const project = isStoryId(id) ? await getProject(id) : null;
  if (!project) return NextResponse.json({ error: "Story not found." }, { status: 404 });
  if (await getOrder(id)) return NextResponse.json({ error: "This story is already paid." }, { status: 409 });
  if (!previewReady(project)) return NextResponse.json({ error: "Your preview isn't ready yet." }, { status: 409 });
  const email = readEmail(((await request.json().catch(() => ({}))) as { email?: unknown }).email);
  if (!email) return NextResponse.json({ error: "Enter a valid email address." }, { status: 422 });
  try {
    const { url, planId } = await storyCheckout(id, filmPrice(project.mainPeople?.length));
    // Saved before the customer pays, so the webhook knows this plan is the right one and where the film goes.
    if (!project.checkoutPlanIds?.includes(planId)) project.checkoutPlanIds = [...(project.checkoutPlanIds || []), planId];
    project.buyerEmail = email;
    await saveProject(project);
    return NextResponse.json({ url });
  } catch (error) {
    console.error("checkout", id, error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Checkout isn't available right now. Please try again." }, { status: 502 });
  }
}
