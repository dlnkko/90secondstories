import { after, NextResponse } from "next/server";
import { normalizeImageMime } from "@/lib/assets";
import { isInternal } from "@/lib/internal";
import { previewLimitMessage, visitorKey } from "@/lib/preview-limits";
import { createStory, planStory, StoryInputError } from "@/lib/stories";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_UPLOAD_BYTES = 4_000_000;

// The funnel's last step. Writing the scenes and drawing the characters costs money, so visitors have a daily limit.
export async function POST(request: Request) {
  const internal = isInternal(request);
  const visitor = internal ? undefined : visitorKey(request);
  if (Number(request.headers.get("content-length") || 0) > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "Those photos are too large. Try smaller ones." }, { status: 413 });
  }
  if (visitor) {
    const limit = await previewLimitMessage(visitor).catch((error) => {
      console.error("preview limit", error);
      return "We couldn't start your story. Please try again in a minute.";
    });
    if (limit) return NextResponse.json({ error: limit }, { status: 429 });
  }
  const form = await request.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Couldn't read that story." }, { status: 400 });
  const files = form.getAll("photo").filter((item): item is File => item instanceof File);
  const names = form.getAll("photoName").map(String);
  try {
    const project = await createStory({
      text: String(form.get("story") || ""),
      style: form.get("style") === "claymation" ? "claymation" : "pixar",
      visitorKey: visitor,
      photos: await Promise.all(
        files.map(async (file, index) => ({
          name: names[index] || "",
          buffer: Buffer.from(await file.arrayBuffer()),
          mime: normalizeImageMime(file.type, file.name),
        })),
      ),
    });
    after(() => planStory(project.id));
    return NextResponse.json({ id: project.id });
  } catch (error) {
    if (error instanceof StoryInputError) return NextResponse.json({ error: error.message }, { status: 422 });
    console.error("create story", error);
    return NextResponse.json({ error: "Couldn't save that story." }, { status: 500 });
  }
}
