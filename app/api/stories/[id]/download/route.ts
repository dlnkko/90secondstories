import { NextResponse } from "next/server";
import { getOrder } from "@/lib/orders";
import { getProject } from "@/lib/store";
import { isStoryId } from "@/lib/story-id";
import { slugify } from "@/lib/ids";
import { projectDeliveredSrc } from "@/lib/video-jobs";

export const runtime = "nodejs";
export const maxDuration = 300;

// The links in the email open here. The film plays in the browser, or saves with ?save=1. The storage link itself is never shown.
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const [project, order] = isStoryId(id) ? await Promise.all([getProject(id), getOrder(id)]) : [null, null];
  const src = project && order ? projectDeliveredSrc(project) : "";
  if (!project || !src) return NextResponse.json({ error: "Film not found." }, { status: 404 });
  const range = request.headers.get("range");
  const file = await fetch(new URL(src, request.url), { headers: range ? { Range: range } : {} });
  if (!file.ok || !file.body) return NextResponse.json({ error: "The film isn't available right now." }, { status: 502 });
  const headers = new Headers({ "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600" });
  for (const name of ["content-length", "content-range"]) {
    const value = file.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (new URL(request.url).searchParams.has("save")) {
    headers.set("Content-Disposition", `attachment; filename="${slugify(project.title)}.mp4"`);
  }
  return new Response(file.body, { status: file.status, headers });
}
