import { after, NextResponse } from "next/server";
import { normalizeImageMime } from "@/lib/assets";
import { createStory, planStory, StoryInputError, type StoryPerson } from "@/lib/stories";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_UPLOAD_BYTES = 4_000_000;

// The funnel's last step: draws the first three people. Nothing else is written until the payment.
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "Those photos are too large. Try smaller ones." }, { status: 413 });
  }
  const form = await request.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Couldn't read that story." }, { status: 400 });
  const files = form.getAll("photo").filter((item): item is File => item instanceof File);
  const names = form.getAll("photoName").map(String);
  try {
    const project = await createStory({
      text: String(form.get("story") || ""),
      style: form.get("style") === "claymation" ? "claymation" : "pixar",
      people: readPeople(form.get("people")),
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
    if (error instanceof SyntaxError) return NextResponse.json({ error: "Couldn't read that story." }, { status: 400 });
    console.error("create story", error);
    return NextResponse.json({ error: "Couldn't save that story." }, { status: 500 });
  }
}

function readPeople(value: FormDataEntryValue | null): StoryPerson[] | undefined {
  if (typeof value !== "string" || !value) return undefined;
  const list = JSON.parse(value) as unknown;
  if (!Array.isArray(list)) return undefined;
  return list.slice(0, 10).map((item) => {
    const person = (item || {}) as Record<string, unknown>;
    const photo = Number(person.photo);
    const years = Number(person.years);
    return {
      name: String(person.name || ""),
      about: String(person.about || ""),
      ...(Number.isInteger(photo) && photo >= 0 ? { photo } : {}),
      ...(person.age === "younger" || person.age === "older" ? { age: person.age } : {}),
      ...(Number.isInteger(years) && years > 0 && years < 100 ? { years } : {}),
    };
  });
}
