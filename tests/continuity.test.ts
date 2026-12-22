import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseNarratorSpan, narratorCutLine } from "../lib/seen-continuity";
import { readPicks, withStillFrames, type StillPick } from "../lib/still-frames";
import { sceneBreaks, splitIntoEqualTakes } from "../lib/timing";

const next = [
  { index: 8, place: "Bank Floor", people: ["Jessica", "Frederick"], action: "They talk." },
  { index: 9, place: "Kitchen", people: ["Jessica"], action: "She cooks." },
];
const pick = (over: Partial<StillPick>): StillPick => ({ frame: 4, kind: "place", name: "Bank Floor", shows: "Rows of desks", scenes: [8], same: [8], ...over });

test("a frame that helps no scene of the next part is left out", () => {
  const raw = {
    startsRightAfter: false,
    frames: [
      { frame: 4, kind: "place", name: "Bank Floor", shows: "Desks", scenes: [8] },
      { frame: 9, kind: "place", name: "Lobby", shows: "Doors", scenes: [] },
      { frame: 12, kind: "place", name: "Street", shows: "Cars", scenes: [3] },
      { frame: 15, kind: "person", name: "Frederick", shows: "White shirt", scenes: [8, 9] },
      { frame: 18, kind: "person", name: "A stranger", shows: "Hat", scenes: [8] },
      { frame: 90, kind: "person", name: "Jessica", shows: "Late", scenes: [8] },
    ],
  };
  const picks = readPicks(raw, next, ["Jessica", "Frederick"], 60);
  assert.deepEqual(picks.map((item) => [item.name, item.scenes]), [["Bank Floor", [8]], ["Frederick", [8]]]);
  assert.equal(readPicks({ ...raw, startsRightAfter: true }, next, ["Jessica"], 60).at(-1)?.kind, "ending");
});

test("every frame is labeled with its own picture number and its scenes, once", () => {
  const prompt = "[CHARACTER ROLES & POSITIONS]\n- @Image1 is Jessica.\n[SCENE BREAKDOWN]\nSCENE 1 | Duration: 5s";
  const stills = [pick({}), pick({ kind: "person", name: "Jessica", shows: "Dark suit", scenes: [8, 9], same: [8] })];
  const numbers = new Map([[8, [1, 2]], [9, [3]]]);
  const once = withStillFrames(prompt, stills, 2, numbers);
  assert.match(once, /@Image3 is Bank Floor\. Rows of desks\. SCENES 1 and 2 happen in this exact place/);
  assert.match(once, /@Image4 is Jessica\. Dark suit\. In SCENES 1, 2 and 3, keep this face, hair and body\. SCENES 1 and 2: these same clothes\. SCENE 3: not these clothes/);
  assert.ok(once.indexOf("@Image4") < once.indexOf("[SCENE BREAKDOWN]"));
  assert.equal(withStillFrames(once, stills, 2, numbers), once);
  assert.equal(withStillFrames(once, [], 2, numbers), prompt);
});

test("the two halves meet where the place or the day changes, when that is near the middle", () => {
  const scene = (index: number, location: string, summary = "They talk.") => ({ index, location, summary, title: "", dialogue: [{ speaker: "Tom", line: "Hello there." }] });
  const scenes = [scene(1, "Bus"), scene(2, "Bus"), scene(3, "Bus"), scene(4, "Bus"), scene(5, "Bus"), scene(6, "Street"), scene(7, "Street"), scene(8, "Street"), scene(9, "Street")];
  const split = (list: typeof scenes) => splitIntoEqualTakes(list.map((item) => item.index), new Map(list.map((item) => [item.index, 10])), 90, 45, sceneBreaks(list)).map((part) => part.sceneIndexes.length);
  assert.deepEqual(split(scenes), [5, 4]);
  // A change far from the middle does not make one half rush.
  assert.deepEqual(split(scenes.map((item) => ({ ...item, location: item.index < 8 ? "Bus" : "Street" }))), split(scenes.map((item) => ({ ...item, location: "Bus" }))));
  assert.equal(sceneBreaks([scene(1, "Bank", "Night. She works."), scene(2, "Bank", "Morning. She smiles.")]).get(2), 2);
});

test("the narrator keeps the voice of the first part where they are heard alone", () => {
  const line = narratorCutLine("VOICES: Tom 8.0-11.0\nNARRATOR: 0.5-6.0", 45);
  assert.equal(line, "NARRATOR: 0.5-4.5");
  assert.equal(chooseNarratorSpan([{ index: 1, voices: `VOICES: none\n${line}`, duration: 45 }])?.end, 4.5);
  assert.equal(narratorCutLine("NARRATOR: none", 45), "");
});
