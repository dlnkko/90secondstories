import assert from "node:assert/strict";
import { test } from "node:test";
import { dialogueProblem, spokenOnScreen, missingPeople } from "../lib/script-structure";

const scene = (cue: string, line: string) => `INT. BANK - NIGHT\n\nJessica looks up.\n\n${cue}\n"${line}"`;
const script = (...scenes: string[]) => `DURATION: 90 seconds\n\nCAST:\nJESSICA - The boss.\nNARRATOR - Heard only.\n\n${scenes.join("\n\n")}`;
const spoken = (count: number) => Array.from({ length: count }, (_, index) => scene(index % 2 ? "JESSICA" : "FREDERICK PATRICK", "I will wait here for you"));

test("a film told only by the narrator is rejected", () => {
  assert.match(dialogueProblem(script(...Array.from({ length: 7 }, () => scene("NARRATOR (V.O.)", "She was his boss.")))), /Only 0 lines/);
});

test("voice-over and off-screen lines do not count as spoken on screen", () => {
  const result = spokenOnScreen(script(scene("JESSICA (V.O.)", "I was tired."), scene("JESSICA (O.S.)", "Hello?"), scene("JESSICA", "You're still here?")));
  assert.deepEqual(result.lines, [{ speaker: "JESSICA", line: '"You\'re still here?"' }]);
});

test("a film full of conversation is accepted, and a sparse one is not", () => {
  const opening = scene("NARRATOR (V.O.)", "In 2001 they met.");
  assert.equal(dialogueProblem(script(opening, ...spoken(18))), "");
  assert.match(dialogueProblem(script(opening, ...spoken(9))), /Only 9 lines/);
  assert.match(dialogueProblem(script(opening, ...spoken(12))), /only 72 words/);
});

test("the words must fit in the film", () => {
  const long = scene("NARRATOR (V.O.)", "word ".repeat(120).trim());
  assert.match(dialogueProblem(script(long, ...spoken(18))), /too many to say in 90 seconds/);
});

test("a script without one of the customer's people is caught", () => {
  const screenplay = "CAST\nROSA, 60.\nTOM, 8.\nINT. KITCHEN - DAY\nRosa hands Tom a plate.";
  assert.deepEqual(missingPeople(screenplay, ["Rosa Martinez", "Tom"]), []);
  assert.deepEqual(missingPeople(screenplay, ["Rosa", "Tom", "Ben"]), ["Ben"]);
});
