import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { recordPayment } from "../lib/orders";
import { shareCode, sharedFilm, sharePath } from "../lib/share";

const ID = "story_b3abb6da-40cf-4e4a-a2ae-66b3a2769ed8";

test("a shared link carries the title and never the buyer's own link", () => {
  const link = sharePath({ id: ID, title: "Two Soles for Michifuz" });
  assert.equal(link, "/watch/two-soles-for-michifuz-b3abb6da40cf");
  assert.equal(sharePath({ id: ID, title: "¿?" }).startsWith("/watch/"), true);
  assert.equal(shareCode("two-soles-for-michifuz-b3abb6da40cf"), "b3abb6da40cf");
  for (const bad of ["two-soles", "b3abb6da", "x-b3abb6da40c%", ID]) assert.equal(shareCode(bad) === "b3abb6da40cf", false);
});

test("only a paid, finished film opens from a shared link", async () => {
  delete process.env.SUPABASE_URL;
  process.chdir(mkdtempSync(path.join(tmpdir(), "share-")));
  mkdirSync("data/projects", { recursive: true });
  const save = (film: string) => writeFileSync(`data/projects/${ID}.json`, JSON.stringify({ id: ID, title: "Two Soles", characters: [], scenes: [], batches: [], references: [], messages: [], updatedAt: new Date().toISOString(), joinedVideoPublicPath: film }));
  save("https://files.example.com/film.mp4");
  assert.equal(await sharedFilm("two-soles-b3abb6da40cf"), null);
  await recordPayment(ID, "pay_1");
  assert.equal((await sharedFilm("two-soles-b3abb6da40cf"))?.project.id, ID);
  assert.equal(await sharedFilm("two-soles-b3abb6da40ce"), null);
  save("");
  assert.equal(await sharedFilm("two-soles-b3abb6da40cf"), null);
});
