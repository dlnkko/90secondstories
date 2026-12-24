import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, test } from "node:test";
import { dueOffers, getOffer, saveCheckout, sendDueOffer } from "../lib/checkouts";
import { recordPayment } from "../lib/orders";
import { filmPrice, offerPrice } from "../lib/price";
import { getProject, normalizeProject } from "../lib/store";
import { publicStory } from "../lib/stories";
import type { Project } from "../lib/types";
import { planPaysFor } from "../lib/whop";

const STORY = "story_0b0f7a52-6f0e-4a53-9a0b-2f3f7c1f5a11";
const OTHER = "story_1b0f7a52-6f0e-4a53-9a0b-2f3f7c1f5a11";
const VISITOR = "visitor@example.com";
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
type Mail = { to: string[]; subject: string; text: string; html: string; headers: Record<string, string> };
let sent: Mail[];
let broken: boolean;

const sendAll = async () => {
  for (const offer of await dueOffers()) await sendDueOffer(offer);
};

beforeEach(() => {
  sent = [];
  broken = false;
  Object.assign(process.env, { RESEND_API_KEY: "re_test", EMAIL_FROM: "films@example.com" });
  delete process.env.SUPABASE_URL;
  process.chdir(mkdtempSync(path.join(tmpdir(), "offer-")));
  mkdirSync("data/projects", { recursive: true });
  for (const id of [STORY, OTHER]) {
    const project = normalizeProject({ id, title: "", style: "pixar", aspectRatio: "9:16", mainPeople: ["Ana"], createdAt: "", updatedAt: "" } as unknown as Project);
    writeFileSync(`data/projects/${id}.json`, JSON.stringify(project));
  }
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    if (broken) return new Response("", { status: 503 });
    sent.push(JSON.parse(String(init.body)));
    return Response.json({ id: "email_1" });
  }) as typeof fetch;
});

test("the offer is 25% off every price, never less than announced", () => {
  const prices = [6, 7, 8, 9, 10].map((people) => filmPrice(people));
  assert.deepEqual(prices, [39, 44, 49, 54, 59]);
  assert.deepEqual(prices.map(offerPrice), [29, 33, 36, 40, 44]);
  assert.ok(prices.every((price) => offerPrice(price) <= price * 0.75));
});

test("someone who left the payment page gets one offer for their own story, 30 minutes later", async () => {
  await saveCheckout(STORY, { email: VISITOR, opened_at: ago(0.4) });
  await sendAll();
  assert.equal(sent.length, 0);
  await saveCheckout(STORY, { email: VISITOR, opened_at: ago(0.6) });
  await sendAll();
  await sendAll();
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].to, [VISITOR]);
  assert.equal(sent[0].subject, "25% off: your film for $29");
  assert.match(sent[0].text, new RegExp(`/story/${STORY}/pay`));
  assert.match(sent[0].headers["List-Unsubscribe"], new RegExp(`/api/stories/${STORY}/stop`));
  const shown = publicStory((await getProject(STORY))!, null, await getOffer(STORY));
  assert.deepEqual([shown.price, shown.regularPrice], [29, 39]);
});

test("nobody gets an offer after paying, saying no, or a day", async () => {
  await saveCheckout(STORY, { email: VISITOR, opened_at: ago(2) });
  await recordPayment(STORY, "pay_1");
  await saveCheckout(OTHER, { email: "no@example.com", opened_at: ago(2), stopped_at: ago(2) });
  await sendAll();
  await saveCheckout(OTHER, { email: "late@example.com", opened_at: ago(25), stopped_at: null });
  await sendAll();
  assert.equal(sent.length, 0);
  assert.equal(await getOffer(STORY), null);
});

test("a second story of the same person gets no second offer", async () => {
  await saveCheckout(STORY, { email: VISITOR, opened_at: ago(3) });
  await sendAll();
  await saveCheckout(OTHER, { email: VISITOR, opened_at: ago(2) });
  await sendAll();
  assert.equal(sent.length, 1);
  assert.deepEqual(await dueOffers(), []);
});

test("an email that fails is tried again, but not forever", async () => {
  broken = true;
  await saveCheckout(STORY, { email: VISITOR, opened_at: ago(2) });
  await assert.rejects(sendAll());
  broken = false;
  await sendAll();
  assert.equal(sent.length, 1);
  broken = true;
  await saveCheckout(OTHER, { email: "x@example.com", opened_at: ago(2) });
  for (let run = 0; run < 5; run += 1) await assert.rejects(sendAll());
  assert.deepEqual(await dueOffers(), []);
});

test("the $29 plan opened for a story pays for that story and no other", () => {
  assert.equal(planPaysFor("plan_29", { checkoutPlanIds: ["plan_29"] }, "plan_ours"), true);
  assert.equal(planPaysFor("plan_ours", { checkoutPlanIds: ["plan_29"] }, "plan_ours"), true);
  assert.equal(planPaysFor("plan_29", {}, "plan_ours"), false);
});
