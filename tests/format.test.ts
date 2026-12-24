import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { submitSeedance25ReferenceVideo } from "../lib/kie";
import { getProject } from "../lib/store";
import { createStory, publicStory } from "../lib/stories";
import { withVideoAccount } from "../lib/video-account";

for (const aspectRatio of ["9:16", "16:9"] as const) {
  test(`a ${aspectRatio} story is saved, shown and filmed in ${aspectRatio}`, async () => {
    delete process.env.SUPABASE_URL;
    process.chdir(mkdtempSync(path.join(tmpdir(), "format-")));
    const { id } = await createStory({
      text: "Tom got on the wrong bus in 1962 and the only empty seat was next to Ana.",
      style: "pixar", aspectRatio, photos: [], people: [{ name: "Tom", about: "a young man with curly hair", kind: "male" }],
    });
    const saved = await getProject(id);
    assert.equal(saved?.aspectRatio, aspectRatio);
    assert.equal(publicStory(saved!, null).aspectRatio, aspectRatio);

    let asked = "";
    globalThis.fetch = (async (_url: string, init: RequestInit) => {
      asked = JSON.parse(String(init.body)).input.aspect_ratio;
      return Response.json({ id: "gen_1" });
    }) as typeof fetch;
    await withVideoAccount({ provider: "revana", apiKey: "test" }, () => submitSeedance25ReferenceVideo({ prompt: "Tom smiles.", duration: 45, aspectRatio: saved!.aspectRatio }));
    assert.equal(asked, aspectRatio);
  });
}
