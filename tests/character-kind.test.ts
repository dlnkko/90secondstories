import assert from "node:assert/strict";
import { test } from "node:test";
import { characterLookFromPhotoPrompt, characterLookFromTextPrompt } from "../lib/style";
import type { Character } from "../lib/types";

const cat = { name: "Michifus", description: "Gray tabby cat, 4, white paws.", kind: "animal" } as Character;

test("a pet is drawn alone, whoever is holding it", () => {
  for (const style of ["pixar", "claymation"] as const) {
    const prompt = characterLookFromPhotoPrompt(style, "", cat);
    assert.match(prompt, /The character is a gray tabby cat\./);
    assert.match(prompt, /Leave out every person in the photo/);
    assert.doesNotMatch(prompt, /clothes shown|waist up/);
  }
  assert.match(characterLookFromTextPrompt(cat, "pixar"), /One animal alone/);
});

test("only the chosen person of a photo is drawn", () => {
  const boy = { name: "Tom", description: "", photoLook: "Boy, 8, slim, brown hair. Wears a red shirt.", kind: "male" } as Character;
  assert.match(characterLookFromPhotoPrompt("pixar", "", boy), /Draw only the man or boy in the photo: Boy, 8, slim, brown hair\. Leave out everyone else/);
  const older = characterLookFromPhotoPrompt("pixar", "", { ...boy, photoAge: "older", photoYears: 60 });
  assert.match(older, /Draw only the man or boy in the photo\. Leave out everyone else/);
  assert.match(older, /60 years old/);
  assert.doesNotMatch(characterLookFromPhotoPrompt("pixar"), /Draw only/);
});
