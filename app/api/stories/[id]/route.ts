import { NextResponse } from "next/server";
import { getOffer } from "@/lib/checkouts";
import { getOrder } from "@/lib/orders";
import { getProject } from "@/lib/store";
import { isStoryId } from "@/lib/story-id";
import { publicStory } from "@/lib/stories";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const project = isStoryId(id) ? await getProject(id) : null;
  if (!project) return NextResponse.json({ error: "Story not found." }, { status: 404 });
  return NextResponse.json(publicStory(project, ...(await Promise.all([getOrder(id), getOffer(id)]))), { headers: { "Cache-Control": "no-store" } });
}
