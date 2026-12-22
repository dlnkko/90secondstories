import assert from "node:assert/strict";
import { test } from "node:test";
import { Webhook } from "standardwebhooks";
import { isStoryId } from "../lib/story-id";
import { filmPrice } from "../lib/price";
import { planPaysFor, readWhopEvent, storyPayment } from "../lib/whop";

const STORY = "story_0b0f7a52-6f0e-4a53-9a0b-2f3f7c1f5a11";
const paid = (data: object, type = "payment.succeeded") => ({ type, data: { id: "pay_1", metadata: { story_id: STORY }, ...data } });

test("a payment for our plan unlocks its story", () => {
  for (const data of [{ variant_id: "plan_ours" }, { plan: { id: "plan_ours" } }]) {
    assert.deepEqual(storyPayment(paid(data)), { storyId: STORY, paymentId: "pay_1", plan: "plan_ours" });
  }
  assert.equal(planPaysFor("plan_ours", {}, "plan_ours"), true);
});

test("another plan, another event, or a payment without a story unlocks nothing", () => {
  assert.equal(planPaysFor("plan_cheap", {}, "plan_ours"), false);
  assert.equal(planPaysFor("", {}, ""), false);
  assert.equal(storyPayment(paid({ variant_id: "plan_ours" }, "payment.failed")), null);
  assert.equal(storyPayment(paid({ variant_id: "plan_ours", metadata: null })), null);
});

test("six people are included and each one after that is $5 more", () => {
  assert.deepEqual([undefined, 1, 6, 7, 10].map((count) => filmPrice(count)), [39, 39, 39, 44, 59]);
});

test("a story with extra people is not unlocked by the standard plan", () => {
  const story = { mainPeople: ["A", "B", "C", "D", "E", "F", "G"], checkoutPlanIds: ["plan_44"] };
  assert.equal(planPaysFor("plan_ours", story, "plan_ours"), false);
  assert.equal(planPaysFor("plan_44", story, "plan_ours"), true);
});

test("only events signed by Whop are read", () => {
  process.env.WHOP_WEBHOOK_SECRET = "ws_test_secret";
  const body = JSON.stringify(paid({ variant_id: "plan_ours" }));
  const now = new Date();
  const signature = new Webhook(Buffer.from("ws_test_secret").toString("base64")).sign("msg_1", now, body);
  const headers = { "webhook-id": "msg_1", "webhook-timestamp": String(Math.floor(now.getTime() / 1000)), "webhook-signature": signature };
  assert.equal(readWhopEvent(body, new Headers(headers)).type, "payment.succeeded");
  assert.throws(() => readWhopEvent(body.replace("pay_1", "pay_2"), new Headers(headers)));
});

test("story ids cannot be used as file paths", () => {
  assert.equal(isStoryId(STORY), true);
  assert.equal(isStoryId("../../package"), false);
});
