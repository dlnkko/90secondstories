import { mimeFromName, readPublicFile } from "./assets";
import { geminiJson, type LabelledImage } from "./gemini";
import { generateCharacterLook } from "./pipeline";
import { PREVIEW_PEOPLE } from "./price";
import { saveProject } from "./store";
import type { Character, Project } from "./types";

// The free preview only draws the first three people the customer named. The payment draws the rest. At about $0.03 a picture it costs about $0.10 at most and Gemini's few cents.
export function previewPeople(project: Project) {
  return project.characters.filter((character) => !character.isExtra).slice(0, PREVIEW_PEOPLE);
}

const LOOK_RULES = `You prepare character pictures for a short animated film about a family's true memory. The customer told the story and named the main people. For each person, return what the picture team needs.

Return JSON: {"people":[{"name":"","description":"","look":""}]}, one entry per person, in the same order, with the name exactly as given.

description: one short paragraph. Start with what they are and their age in this story, like "Man, 43," or "Golden retriever, 3,". Then build, face, hair, and skin. End with a sentence that starts "Wears" and names the clothes they wear in this story.
look: for a person without a photo, one vivid sentence for an image model that draws this one character: the same details, as they would look in this story. For a person with a photo, an empty string.

Rules:
- Every detail the customer wrote about a person is kept, with the same meaning. Never change, soften, or drop one. 43 stays 43. A mustache stays a mustache. A red dress stays red.
- The age is the age in the story, not today. Take it from what they wrote about the person, or from the story. If nobody says, choose an age that fits the story.
- Fill in only what they left open, using the story, the place, and the year: clothes, hair, and glasses of that time and place. Ordinary, believable choices. Nothing glamorous and nothing in costume.
- With a photo, the photo decides everything and the story decides nothing. Describe only what you see in it: the age they look in the photo, build, face, hair, skin, and the clothes they wear in it. Ignore any other age or clothes the story gives them.
- With a photo marked younger or older, keep the face, eyes, and skin tone of the photo, and describe the same person at the age asked for. Give that age as an exact number right after what they are, like "Woman, 24,". Without a number, take the age from the story, and if the story does not say, choose one clearly on that side of the photo. Hair color, hairline, and build are those of that age. Glasses they wear in the photo stay. The clothes are the ones they wear in the story, right for its place and year.
- A pet is that animal, with its breed, color, and size. Clothes only if the customer gave it some.
- Do not write a style, a background, a camera, or other people.`;

// The uploaded photos, so the words about each person match their picture.
async function castPhotos(project: Project, leads: Character[]): Promise<LabelledImage[]> {
  const photos = await Promise.all(
    leads.map(async (character) => {
      const photo = project.references.find((item) => item.id === character.sourceRefId);
      if (!photo?.originalPublicPath) return [];
      const data = await readPublicFile(photo.originalPublicPath);
      return [{ label: `Photo of ${character.name}:`, mime: mimeFromName(photo.originalFileName || photo.originalPublicPath), data: data.toString("base64") }];
    }),
  );
  return photos.flat();
}

// What the script writer needs to know about the people drawn from a photo.
export function photoLooks(project: Project) {
  const lines = project.characters
    .filter((character) => character.photoLook)
    .map((character) => `- ${character.name}: ${character.photoLook}`);
  return lines.length ? `\n\nHow these people look, taken from their photos. This is their age and their clothes in the film:\n${lines.join("\n")}` : "";
}

function photoMark(character: Character) {
  if (!character.sourceRefId) return " (no photo)";
  if (!character.photoAge) return " (photo uploaded)";
  return ` (photo uploaded, make them ${character.photoAge} than in the photo${character.photoYears ? `: ${character.photoYears} years old` : ""})`;
}

type Prepared = { people?: Array<{ name?: string; description?: string; look?: string }> };

async function prepareCast(project: Project, signal: AbortSignal) {
  const leads = project.characters.filter((character) => !character.isExtra);
  const input = [
    "STORY:",
    project.scriptSource || project.scriptText,
    "",
    "PEOPLE:",
    ...leads.map(
      (character) =>
        `- ${character.name}${character.description ? `: ${character.description}` : ""}${photoMark(character)}`,
    ),
  ].join("\n");
  const prepared = await geminiJson<Prepared>(LOOK_RULES, input, signal, await castPhotos(project, leads));
  leads.forEach((character, index) => {
    const item = prepared.people?.find((entry) => entry.name?.trim().toLowerCase() === character.name.toLowerCase()) || prepared.people?.[index];
    if (item?.description?.trim()) character.description = item.description.trim();
    if (character.sourceRefId && item?.description?.trim()) character.photoLook = item.description.trim();
    if (!character.sourceRefId && item?.look?.trim()) character.lookPrompt = item.look.trim();
  });
  project.castPrepared = true;
  await saveProject(project);
}

// Gemini writes each person's look, then GPT Image on fal draws them in the chosen style, from the photo or from the words.
export async function drawPreviewCast(project: Project, signal: AbortSignal) {
  if (!project.castPrepared) await prepareCast(project, signal);
  for (let pass = 0; pass < 2; pass += 1) {
    const missing = previewPeople(project).filter((character) => !character.portraitRemoteUrl && !character.portraitPublicPath);
    if (!missing.length) return;
    await Promise.allSettled(missing.map((character) => generateCharacterLook(project, character, () => undefined, signal)));
    signal.throwIfAborted();
  }
  const failed = previewPeople(project).filter((character) => !character.portraitPublicPath);
  if (failed.length) throw new Error(`Couldn't draw ${failed.map((character) => character.name).join(", ")}.`);
}
