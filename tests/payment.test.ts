import assert from "node:assert/strict";
import { test } from "node:test";
import { Webhook } from "standardwebhooks";
import { isStoryId } from "../lib/story-id";
import { paidStory, readWhopEvent } from "../lib/whop";

const STORY = "story_0b0f7a52-6f0e-4a53-9a0b-2f3f7c1f5a11";
const paid = (data: object, type = "payment.succeeded") => ({ type, data: { id: "pay_1", metadata: { story_id: STORY }, ...data } });

test("a payment for our plan unlocks its story", () => {
  assert.deepEqual(paidStory(paid({ variant_id: "plan_ours" }), "plan_ours"), { storyId: STORY, paymentId: "pay_1" });
  assert.deepEqual(paidStory(paid({ plan: { id: "plan_ours" } }), "plan_ours"), { storyId: STORY, paymentId: "pay_1" });
});

test("another plan, another event, or a payment without a story unlocks nothing", () => {
  assert.equal(paidStory(paid({ variant_id: "plan_cheap" }), "plan_ours"), null);
  assert.equal(paidStory(paid({ variant_id: "plan_ours" }, "payment.failed"), "plan_ours"), null);
  assert.equal(paidStory(paid({ variant_id: "plan_ours", metadata: null }), "plan_ours"), null);
  assert.equal(paidStory(paid({ variant_id: "plan_ours" }), ""), null);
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
