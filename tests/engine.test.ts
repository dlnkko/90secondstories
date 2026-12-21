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

test("a 90 second story is always two parts of 45 seconds, cut between scenes", () => {
  const lengths = [[], [12, 14, 13, 15, 12, 14, 10], [30, 4, 4, 30, 4, 18], [3, 3, 3, 3, 3, 3, 40, 3, 3], [8, 7, 9, 6, 11, 5, 8, 9, 7, 6], [10, 10]];
  for (const list of lengths) {
    const project = film();
    if (list.length) project.scenes = list.map((estimatedSeconds, index) => ({ ...project.scenes[index], estimatedSeconds }));
    planSeedanceBatches(project);
    assert.deepEqual(project.batches.map((batch) => batch.duration), [45, 45], list.join());
    assert.deepEqual(project.batches.flatMap((batch) => batch.sceneIndexes), project.scenes.map((scene) => scene.index));
    for (const batch of project.batches) {
      const spans = batch.sceneIndexes.map((index) => project.scenes.find((scene) => scene.index === index)!.estimatedSeconds);
      assert.ok(spans.every((span) => span >= 1), spans.join());
      assert.equal(Math.round(spans.reduce((sum, span) => sum + span, 0) * 10), 450);
      assert.ok(batch.videoPrompt.length < 20_000, String(batch.videoPrompt.length));
    }
  }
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

test("a story stays in preparation until its characters are drawn", () => {
  const project = film();
  project.planStage = "looks";
  project.taskError = "A try failed and will be repeated.";
  assert.equal(publicStory(project, null).status, "planning");
  delete project.planStage;
  assert.equal(publicStory(project, null).status, "preview_failed");
});
