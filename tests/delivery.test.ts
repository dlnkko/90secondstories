import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, test } from "node:test";
import { readEmail } from "../lib/email";
import { getOrder, recordPayment, updateOrder } from "../lib/orders";
import { normalizeProject } from "../lib/store";
import { advanceOrder, announceStart } from "../lib/stories";
import type { Project } from "../lib/types";

const STORY = "story_0b0f7a52-6f0e-4a53-9a0b-2f3f7c1f5a11";
const BUYER = "buyer@example.com";
const OWNER = "owner@example.com";
type Mail = { to: string; subject: string; text: string };
let sent: Mail[];
let refused: number;

// A finished, paid film in an empty folder, with Resend replaced by reply().
async function finishedFilm(reply: (mail: Mail, call: number) => Response | null, film = "https://files.example.com/film.mp4") {
  process.chdir(mkdtempSync(path.join(tmpdir(), "delivery-")));
  mkdirSync("data/projects", { recursive: true });
  const project = normalizeProject({
    id: STORY, title: "Film", style: "pixar", aspectRatio: "9:16", scriptName: "", scriptText: "", storyMode: "manual", keepGenerating: false,
    characters: [], scenes: [], batches: [], references: [], messages: [], pendingQuestions: [], createdAt: "", updatedAt: "",
    joinedVideoPublicPath: film,
  } as unknown as Project);
  writeFileSync(`data/projects/${STORY}.json`, JSON.stringify(project));
  await recordPayment(STORY, "pay_1");
  await updateOrder(STORY, { started_at: new Date().toISOString(), email: BUYER });
  const running = new Set<string>();
  let calls = 0;
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    const mail = { to: body.to[0], subject: body.subject, text: body.text };
    const key = (init.headers as Record<string, string>)["Idempotency-Key"];
    if (running.has(key)) {
      refused += 1;
      return Response.json({ statusCode: 409, name: "concurrent_idempotent_requests" }, { status: 409 });
    }
    running.add(key);
    await new Promise((resolve) => setTimeout(resolve, 50));
    running.delete(key);
    const failure = reply(mail, (calls += 1));
    if (failure) return failure;
    sent.push(mail);
    return Response.json({ id: "email_1" });
  }) as typeof fetch;
}

beforeEach(() => {
  sent = [];
  refused = 0;
  Object.assign(process.env, { RESEND_API_KEY: "re_test", EMAIL_FROM: "films@example.com", ALERT_EMAIL: OWNER });
  delete process.env.SUPABASE_URL;
});

test("two runs that finish the same film together send one email and no alert", async () => {
  await finishedFilm(() => null);
  await Promise.all([advanceOrder(STORY, [0]), advanceOrder(STORY, [0])]);
  assert.equal(refused, 1);
  assert.deepEqual(sent.map((mail) => mail.to), [BUYER]);
  const order = await getOrder(STORY);
  assert.ok(order?.emailed_at);
  assert.equal(order?.alerted_at, null);
});

test("a short email failure is retried without an alert", async () => {
  await finishedFilm((_mail, call) => (call === 1 ? new Response("", { status: 503 }) : null));
  await advanceOrder(STORY, [0, 0]);
  assert.deepEqual(sent.map((mail) => mail.to), [BUYER]);
  assert.equal((await getOrder(STORY))?.alerted_at, null);
});

test("an email that keeps failing warns the owner, and a later run still delivers it", async () => {
  let broken = true;
  await finishedFilm((mail) => (broken && mail.to === BUYER ? Response.json({ name: "validation_error" }, { status: 422 }) : null));
  await advanceOrder(STORY, [0, 0]);
  assert.deepEqual(sent.map((mail) => mail.to), [OWNER]);
  assert.match(sent[0].text, /Resend returned 422 \(validation_error\)/);
  assert.equal((await getOrder(STORY))?.emailed_at, null);
  broken = false;
  await advanceOrder(STORY, [0]);
  assert.deepEqual(sent.map((mail) => mail.to), [OWNER, BUYER]);
  assert.ok((await getOrder(STORY))?.emailed_at);
});

test("the buyer hears that the film is on its way, and a failure is retried without an alert", async () => {
  await finishedFilm((_mail, call) => (call === 1 ? new Response("", { status: 503 }) : null), "");
  await announceStart(STORY, [0]);
  assert.deepEqual(sent.map((mail) => [mail.to, mail.subject]), [[BUYER, "Your film is on its way"]]);
  assert.equal((await getOrder(STORY))?.emailed_at, null);
});

test("a film that is already finished gets only the ready email", async () => {
  await finishedFilm(() => null);
  await Promise.all([announceStart(STORY, [0]), advanceOrder(STORY, [0])]);
  assert.deepEqual(sent.map((mail) => mail.subject), ["Your film is ready"]);
});

test("the email given before paying is saved with the payment, and a repeated payment event keeps it", async () => {
  process.chdir(mkdtempSync(path.join(tmpdir(), "delivery-")));
  mkdirSync("data/projects", { recursive: true });
  await recordPayment(STORY, "pay_1", readEmail(" Buyer@Example.com "));
  await recordPayment(STORY, "pay_1");
  assert.equal((await getOrder(STORY))?.email, BUYER);
  assert.deepEqual(["", "no", "a@b", "a b@c.com", undefined].map(readEmail), ["", "", "", "", ""]);
});

test("the moment between the plan and the first render raises no alert, and a film that really stopped does", async () => {
  await finishedFilm(() => null, "");
  const file = `data/projects/${STORY}.json`;
  const project = JSON.parse(readFileSync(file, "utf8"));
  project.filmPlanRequested = true;
  project.scenes = [{ id: "s1", index: 1, title: "", summary: "Ana waves.", location: "Park", characterNames: ["Ana"], extraNames: [], dialogue: [], estimatedSeconds: 4, camera: "", shots: [] }];
  project.characters = [{ id: "a", name: "Ana", slug: "ana", description: "Woman, 30.", voiceNotes: "", isExtra: false, lookConfirmed: false, clips: [], portraitPublicPath: "https://files.example.com/ana.jpg" }];
  writeFileSync(file, JSON.stringify(project));
  await advanceOrder(STORY, [0]);
  assert.equal(sent.length, 0);
  await updateOrder(STORY, { started_at: new Date(Date.now() - 5 * 60_000).toISOString() });
  await advanceOrder(STORY, [0]);
  assert.deepEqual(sent.map((mail) => mail.to), [OWNER]);
});
