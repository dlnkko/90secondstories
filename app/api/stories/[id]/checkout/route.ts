import { NextResponse } from "next/server";
import { getOrder } from "@/lib/orders";
import { getProject } from "@/lib/store";
import { isStoryId } from "@/lib/story-id";
import { previewReady } from "@/lib/stories";
import { storyCheckoutUrl } from "@/lib/whop";

export const runtime = "nodejs";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const project = isStoryId(id) ? await getProject(id) : null;
  if (!project) return NextResponse.json({ error: "Story not found." }, { status: 404 });
  if (await getOrder(id)) return NextResponse.json({ error: "This story is already paid." }, { status: 409 });
  if (!previewReady(project)) return NextResponse.json({ error: "Your preview isn't ready yet." }, { status: 409 });
  try {
    return NextResponse.json({ url: await storyCheckoutUrl(id) });
  } catch (error) {
    console.error("checkout", id, error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Checkout isn't available right now. Please try again." }, { status: 502 });
  }
}
