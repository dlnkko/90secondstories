import { after, NextResponse } from "next/server";
import { normalizeImageMime } from "@/lib/assets";
import { isInternal } from "@/lib/internal";
import { createStory, planStory, StoryInputError } from "@/lib/stories";

export const runtime = "nodejs";
export const maxDuration = 300;

// Writing the scenes and drawing the characters costs money, so this stays internal
// until the funnel exists with its own limits.
export async function POST(request: Request) {
  if (!isInternal(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const form = await request.formData();
  const files = form.getAll("photo").filter((item): item is File => item instanceof File);
  const names = form.getAll("photoName").map(String);
  try {
    const project = await createStory({
      text: String(form.get("story") || ""),
      style: form.get("style") === "claymation" ? "claymation" : "pixar",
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
