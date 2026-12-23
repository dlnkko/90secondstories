import assert from "node:assert/strict";
import { test } from "node:test";
import { refineStoryLeads } from "../lib/refs";
import { namelessPrompt } from "../lib/pipeline";
import { photoLooks } from "../lib/preview-cast";
import { characterLookFromPhotoPrompt, characterLookFromTextPrompt, characterLookPrompt } from "../lib/style";
import type { Character, Project } from "../lib/types";

const tom = {
  id: "tom", name: "Tom", slug: "tom", clips: [], isExtra: false, voiceNotes: "",
  description: "24-year-old man, short brown hair. Wears a white shirt, gray wool vest, no coat, 1962 style.",
} as unknown as Character;

test("clothes the story says are missing are never worn", () => {
  const prompt = characterLookPrompt(tom, "pixar", "");
  assert.match(prompt, /Wearing a white shirt, gray wool vest, 1962 style\./);
  assert.match(prompt, /Not wearing: coat\./);
});

test("the picture prompt never carries the person's name", () => {
  const fred = { ...tom, name: "Frederick Patrick", lookPrompt: "Frederick Patrick is a man, 30, black hair. Frederick smiles." } as Character;
  for (const prompt of [characterLookFromTextPrompt(fred, "pixar"), characterLookPrompt(fred, "claymation", "")]) {
    assert.doesNotMatch(namelessPrompt(prompt, fred.name), /Frederick|Patrick/);
  }
  assert.match(namelessPrompt("portrait of José, a man. José smiles.", "José"), /^portrait of a character, a man\. this character smiles\.$/);
});

test("a photo keeps its own age and clothes, and only the style changes", () => {
  const prompt = characterLookFromPhotoPrompt("claymation");
  assert.match(prompt, /the age they have in the photo\..*Wearing the clothes shown in the attached photo/);
  assert.match(prompt, /clay/);
});

test("a photo is drawn younger or older only when the customer asks", () => {
  const younger = characterLookFromPhotoPrompt("pixar", "", { ...tom, photoAge: "younger" });
  assert.match(younger, /Draw this same person 24 years old.*Clearly younger.*Wearing a white shirt/);
  assert.doesNotMatch(younger, /the age they have in the photo/);
  assert.match(characterLookFromPhotoPrompt("pixar", "", { ...tom, photoAge: "older", photoYears: 80 }), /80 years old.*Clearly older/);
  assert.match(characterLookFromPhotoPrompt("pixar", "", tom), /the age they have in the photo\./);
});

test("the script writer hears how the people with a photo look, and only them", () => {
  const project = { characters: [{ ...tom, photoLook: tom.description }, { ...tom, name: "Ana" }] } as unknown as Project;
  assert.match(photoLooks(project), /- Tom: 24-year-old man/);
  assert.doesNotMatch(photoLooks(project), /Ana/);
  assert.equal(photoLooks({ characters: [tom] } as unknown as Project), "");
});

test("repeated capitalized words do not become characters", () => {
  const scene = (index: number) => ({
    id: `s${index}`, index, title: "The Bus", summary: "The Bus stops. Tom looks at the Yarn.", location: "City Bus",
    characterNames: ["Tom"], extraNames: [], dialogue: [], estimatedSeconds: 4, camera: "wide", shots: [],
  });
  const project = { characters: [{ ...tom }], scenes: [scene(1), scene(2), scene(3)], references: [], scriptText: "" } as unknown as Project;
  refineStoryLeads(project);
  assert.deepEqual(project.characters.map((character) => character.name), ["Tom"]);
});

test("the age is read however the description writes it", () => {
  const aged = (description: string) => characterLookPrompt({ ...tom, description }, "pixar", "");
  assert.match(aged("Woman, 23, slim build. Wears a yellow top."), / 23 years old, and clearly that age/);
  assert.match(aged("Stocky man, about 50, round face."), / 50 years old, and clearly that age/);
  assert.doesNotMatch(aged("Tall man, 5'10\", short hair."), /clearly that age/);
});
