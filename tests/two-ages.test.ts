import assert from "node:assert/strict";
import { test } from "node:test";
import { charactersPresent } from "../lib/continuity";
import { namelessPrompt } from "../lib/pipeline";
import { previewPeople } from "../lib/preview-cast";
import { assignCharacterSourcePhotos } from "../lib/refs";
import { spokenOnScreen } from "../lib/script-structure";
import { characterLookFromPhotoPrompt, characterLookFromTextPrompt, englishSpeakerName, hideOpeningOutfit } from "../lib/style";
import { castName, settleTwoAges, shortName, twoAgeNames, twoAgesProblem, wholeName, withoutUnseenAges } from "../lib/two-ages";
import type { Character, Project, Scene } from "../lib/types";

const person = (id: string, name: string, more: Partial<Character> = {}) =>
  ({ id, name, slug: id, description: "", voiceNotes: "", isExtra: false, lookConfirmed: false, clips: [], ...more }) as Character;
const scene = (index: number, summary: string, characterNames: string[], speaker = "") =>
  ({ id: `s${index}`, index, title: "", summary, location: "Kitchen", characterNames, extraNames: [], dialogue: speaker ? [{ speaker, line: "I'm here." }] : [], estimatedSeconds: 4, camera: "", shots: [] }) as unknown as Scene;
const gaby = twoAgeNames("Mama Gaby");

test("a name of several words is never cut", () => {
  assert.equal(englishSpeakerName("Mama Gaby"), "Mama Gaby");
  assert.equal(englishSpeakerName("Tom, 24"), "Tom");
  assert.deepEqual(["Frederick Patrick", "Mama Gaby", "Young Gaby", "Ana"].map(shortName), ["Frederick", "Gaby", "Young Gaby", "Ana"]);
  const project = { mainPeople: ["Mama Gaby", "Mama Rosa"], castNames: ["Mama Gaby", "Mama Rosa"] } as Project;
  assert.deepEqual(["MAMA GABY", "Gaby", "Rosa", "Mama", "Pedro"].map((name) => castName(project, name)), ["Mama Gaby", "Mama Gaby", "Mama Rosa", "", ""]);
});

test("names with accents speak on screen", () => {
  assert.equal(spokenOnScreen('INT. BAR - DAY\n\nJOSÉ\n"Is this seat taken?"').lines.length, 1);
});

test("each scene keeps one age of the person, also when it only says the plain name", () => {
  const project = {
    twoAges: [gaby], characters: [person("a", gaby.then), person("b", gaby.now)],
    scenes: [
      scene(1, "Young Mama Gaby sells oranges.", [gaby.then], gaby.then),
      scene(2, "Mama Gaby laughs.", ["Mama Gaby"], "Mama Gaby"),
      scene(3, "Older Mama Gaby holds an old photo of the market.", [gaby.now, gaby.then], gaby.now),
      scene(4, "Gaby closes the door.", ["Gaby"]),
    ],
  } as unknown as Project;
  settleTwoAges(project);
  assert.deepEqual(project.scenes.map((item) => item.characterNames), [[gaby.then], [gaby.then], [gaby.now], [gaby.now]]);
  assert.equal(project.scenes[0].summary, "Young Mama Gaby sells oranges.");
  assert.equal(project.scenes[1].summary, "Young Mama Gaby laughs.");
  assert.equal(project.scenes[1].dialogue[0].speaker, gaby.then);
  assert.deepEqual(project.scenes.map((item) => charactersPresent(project, item)), [[gaby.then], [gaby.then], [gaby.now], [gaby.now]]);
});

test("a script with both ages in one scene, or a line for neither, is caught", () => {
  const good = 'INT. MARKET - DAY\nYoung Mama Gaby waves.\n\nYOUNG MAMA GABY\n"Oranges!"\n\nINT. HOME - DAY\nOlder Mama Gaby smiles.';
  assert.equal(twoAgesProblem(good, [gaby]), "");
  assert.match(twoAgesProblem("INT. HOME - DAY\nOlder Mama Gaby looks at Young Mama Gaby.", [gaby]), /same scene/);
  assert.match(twoAgesProblem('INT. HOME - DAY\nShe smiles.\n\nMAMA GABY\n"Hello."', [gaby]), /YOUNG MAMA GABY or OLDER MAMA GABY/);
});

test("two ages share their photo, and nobody else gets it", () => {
  const photo = { id: "ref_1", kind: "character", label: "Mama Gaby", status: "ready", originalPublicPath: "/a.jpg", originalFileName: "a.jpg", notes: "" };
  const project = {
    mainPeople: ["Mama Gaby", "Tom"], twoAges: [gaby], references: [photo],
    characters: [person("a", gaby.then, { sourceRefId: "ref_1" }), person("b", gaby.now, { sourceRefId: "ref_1" }), person("c", "Tom"), person("d", "Mama Gaby's teacher")],
  } as unknown as Project;
  assert.deepEqual([...assignCharacterSourcePhotos(project).keys()], ["a", "b"]);
});

test("the preview counts a person at two ages once", () => {
  const project = { twoAges: [gaby], characters: [gaby.then, gaby.now, "Tom", "Ana", "Luis"].map((name) => person(name, name)) } as unknown as Project;
  assert.deepEqual(previewPeople(project).map((item) => item.name), [gaby.then, gaby.now, "Tom", "Ana"]);
});

test("the picture prompt keeps the age and drops the name", () => {
  assert.doesNotMatch(namelessPrompt("Young Mama Gaby is a Young woman. Gaby smiles.", gaby.then), /Gaby/);
  assert.match(namelessPrompt("A Young woman.", gaby.then), /Young woman/);
});

test("the picture prompt always says what the person is", () => {
  const jose = person("j", "José", { description: "Man, 22, thin build.", lookPrompt: "A slender 22-year-old market vendor in a straw hat." });
  assert.match(characterLookFromTextPrompt(jose, "pixar"), /The character is a man\./);
  assert.match(characterLookFromPhotoPrompt("pixar", "", { ...jose, photoAge: "older", photoYears: 70 }), /70 years old.*The character is a man\./);
});

test("a part of the video only gets the age it shows", () => {
  const project = { twoAges: [gaby], scenes: [scene(1, "", [gaby.then, "Tom"]), scene(2, "", [gaby.now])] } as unknown as Project;
  const images = [gaby.then, gaby.now, "Tom"].map((name) => ({ kind: "character", name }));
  assert.deepEqual(withoutUnseenAges(project, [1], images).map((item) => item.name), [gaby.then, "Tom"]);
  assert.equal(withoutUnseenAges(project, [1, 2], images).length, 3);
});

test("a name that ends in an accent is found whole", () => {
  assert.match("José waves.", new RegExp(wholeName("José")));
  assert.doesNotMatch("Josés and Anabel", new RegExp(`${wholeName("José")}|${wholeName("Ana")}`));
});

test("clothes used in the action are not cut out of it", () => {
  const project = { scenes: [], characters: [person("j", "José", { description: "Man. He wears a brown hat and a green shirt." })] } as unknown as Project;
  assert.equal(hideOpeningOutfit("José walks up with his hat turning in one hand.", project), "José walks up with his hat turning in one hand.");
  assert.equal(hideOpeningOutfit("José, in his green shirt and brown hat, waves.", project), "José, waves.");
  assert.equal(hideOpeningOutfit("José sits at the table in his green shirt with a cup.", project), "José sits at the table with a cup.");
});
