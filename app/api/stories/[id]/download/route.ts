import { NextResponse } from "next/server";
import { filmResponse } from "@/lib/film-response";
import { getOrder } from "@/lib/orders";
import { getProject } from "@/lib/store";
import { isStoryId } from "@/lib/story-id";
import { projectDeliveredSrc } from "@/lib/video-jobs";

export const runtime = "nodejs";
export const maxDuration = 300;

// The buyer's own links, in the email and on their page, open here.
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const [project, order] = isStoryId(id) ? await Promise.all([getProject(id), getOrder(id)]) : [null, null];
  const src = project && order ? projectDeliveredSrc(project) : "";
  if (!project || !src) return NextResponse.json({ error: "Film not found." }, { status: 404 });
  return filmResponse(request, project.title, src);
}
