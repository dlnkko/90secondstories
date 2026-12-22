import assert from "node:assert/strict";
import { test } from "node:test";
import { dialogueProblem, spokenOnScreen } from "../lib/script-structure";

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

test("the people on screen must say more than the narrator", () => {
  assert.equal(dialogueProblem(script(scene("NARRATOR (V.O.)", "In 2001 they met."), ...spoken(7))), "");
  assert.match(dialogueProblem(script(scene("NARRATOR (V.O.)", "word ".repeat(60)), ...spoken(7))), /more than the narrator/);
});
