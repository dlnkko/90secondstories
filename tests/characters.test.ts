import assert from "node:assert/strict";
import { test } from "node:test";
import { refineStoryLeads } from "../lib/refs";
import { namelessPrompt } from "../lib/pipeline";
import { characterLookFromPhotoPrompt, characterLookFromTextPrompt, characterLookPrompt } from "../lib/style";
import type { Character, Project } from "../lib/types";

const tom = {
  id: "tom", name: "Tom", slug: "tom", clips: [], isExtra: false, voiceNotes: "",
  description: "24-year-old man, short brown hair. Wears a white shirt, gray wool vest, no coat, 1962 style.",
} as unknown as Character;

test("clothes the story says are missing are never worn", () => {
  for (const prompt of [characterLookPrompt(tom, "pixar", ""), characterLookFromPhotoPrompt(tom, "pixar")]) {
    assert.match(prompt, /Wearing a white shirt, gray wool vest, 1962 style\./);
    assert.match(prompt, /Not wearing: coat\./);
  }
});

test("the picture prompt never carries the person's name", () => {
  const fred = { ...tom, name: "Frederick Patrick", lookPrompt: "Frederick Patrick is a man, 30, black hair. Frederick smiles." } as Character;
  for (const prompt of [characterLookFromTextPrompt(fred, "pixar"), characterLookPrompt(fred, "claymation", ""), characterLookFromPhotoPrompt(fred, "pixar")]) {
    assert.doesNotMatch(namelessPrompt(prompt, fred.name), /Frederick|Patrick/);
  }
  assert.match(namelessPrompt("portrait of José, a man. José smiles.", "José"), /^portrait of a character, a man\. this character smiles\.$/);
});

test("a photo becomes a character at the age in the story", () => {
  assert.match(characterLookFromPhotoPrompt(tom, "claymation"), /Draw them at 24/);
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
  const aged = (description: string) => characterLookFromPhotoPrompt({ ...tom, description }, "pixar");
  assert.match(aged("Woman, 23, slim build. Wears a yellow top."), /Draw them at 23/);
  assert.match(aged("Stocky man, about 50, round face."), /Draw them at 50/);
  assert.doesNotMatch(aged("Tall man, 5'10\", short hair."), /Draw them at/);
});
