import assert from "node:assert/strict";
import { test } from "node:test";
import { planSeedanceBatches } from "../lib/pipeline";
import { packedScenePrompt } from "../lib/style";
import { normalizeProject } from "../lib/store";
import { publicStory } from "../lib/stories";
import type { Project } from "../lib/types";

function film(): Project {
  const person = (name: string, description: string) => ({
    id: name, name, slug: name.toLowerCase(), description, voiceNotes: "warm", isExtra: false, lookConfirmed: false, clips: [],
    portraitRemoteUrl: `https://example.com/${name}.png`, portraitPublicPath: `https://example.com/${name}.png`,
  });
  return normalizeProject({
    id: "story_test", title: "The Wrong Bus", style: "pixar", aspectRatio: "9:16", scriptName: "", storyMode: "manual",
    scriptText: "Tom boards the wrong bus and meets Ana.", targetDurationSeconds: 90,
    characters: [person("Tom", "a 24-year-old man, slim, brown curly hair, denim jacket"), person("Ana", "a 23-year-old woman, black bob, yellow raincoat")],
    scenes: Array.from({ length: 22 }, (_, index) => ({
      index: index + 1, title: `Beat ${index + 1}`, summary: index % 2 ? "Ana turns toward Tom and smiles." : "Tom grips the rail as the bus sways.",
      location: "city bus", characters: ["Tom", "Ana"], dialogue: [], estimatedSeconds: index < 2 ? 5 : 4, camera: index % 2 ? "close-up, eye level" : "medium shot, eye level",
    })),
    batches: [], references: [], messages: [], pendingQuestions: [], createdAt: "", updatedAt: "",
  } as unknown as Project);
}

test("a 90 second story is planned whole, in clips of at most 30 seconds", () => {
  const project = film();
  planSeedanceBatches(project);
  assert.equal(project.batches.reduce((sum, batch) => sum + batch.duration, 0), 90);
  assert.ok(project.batches.every((batch) => batch.duration <= 30));
  assert.deepEqual(project.batches.flatMap((batch) => batch.sceneIndexes), project.scenes.map((scene) => scene.index));
});

test("the video prompt has no product in it", () => {
  const project = film();
  planSeedanceBatches(project);
  for (const batch of project.batches) {
    const prompt = packedScenePrompt(project, batch.sceneIndexes);
    assert.ok(prompt.length > 200);
    assert.doesNotMatch(prompt, /product|package|brand|logo/i);
  }
});

test("the page never receives the script, the prompts or the film's storage link", () => {
  const project = film();
  project.joinedVideoPublicPath = "https://files.example.com/secret.mp4";
  const text = JSON.stringify(publicStory(project, null));
  assert.equal(publicStory(project, null).status, "preview");
  assert.doesNotMatch(text, /secret\.mp4|wrong bus and meets/);
});

test("a story stays in preparation until its last step is done", () => {
  const project = film();
  project.planStage = "cast";
  project.taskError = "A try failed and will be repeated.";
  assert.equal(publicStory(project, null).status, "planning");
  delete project.planStage;
  assert.equal(publicStory(project, null).status, "preview_failed");
});
