import { NextResponse } from "next/server";
import { getOffer, openCheckout } from "@/lib/checkouts";
import { getOrder } from "@/lib/orders";
import { getProject } from "@/lib/store";
import { isStoryId } from "@/lib/story-id";
import { previewReady } from "@/lib/stories";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The button in the offer email: straight to the payment page, at the price the email promised.
// Anything unexpected leads to the story page, which knows what to show.
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const page = new URL(`/story/${encodeURIComponent(id)}`, request.url);
  try {
    const project = isStoryId(id) ? await getProject(id) : null;
    const offer = project && !(await getOrder(id)) && previewReady(project) ? await getOffer(id) : null;
    if (project && offer && project.buyerEmail) return NextResponse.redirect(await openCheckout(project, offer), 303);
  } catch (error) {
    console.error("offer checkout", id, error instanceof Error ? error.message : error);
  }
  return NextResponse.redirect(page, 303);
}
