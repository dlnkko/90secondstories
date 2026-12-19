import { WhopClient } from "@whop/sdk";
import { Webhook } from "standardwebhooks";
import { CANONICAL_ORIGIN } from "./site";

function config() {
  return {
    apiKey: process.env.WHOP_API_KEY || "",
    webhookSecret: process.env.WHOP_WEBHOOK_SECRET || "",
    companyId: process.env.WHOP_COMPANY_ID || "",
    planId: process.env.WHOP_PLAN_ID || "",
  };
}

// The $39 payment link, carrying the story it pays for and returning to that story.
export async function storyCheckoutUrl(storyId: string) {
  const { apiKey, companyId, planId } = config();
  if (!apiKey || !companyId || !planId) throw new Error("Whop is not configured.");
  const session = await new WhopClient({ token: apiKey }).checkoutConfigurations.create({
    account_id: companyId,
    variant_id: planId,
    metadata: { story_id: storyId },
    redirect_url: `${CANONICAL_ORIGIN}/story/${storyId}`,
  });
  if (!session.purchase_url) throw new Error("Whop returned no payment link.");
  return session.purchase_url;
}

type WhopPayment = {
  id?: string;
  // Whop renamed plans to variants. Webhooks pinned to an older version still send plan.
  variant_id?: string | null;
  plan_id?: string;
  plan?: { id?: string } | string | null;
  metadata?: Record<string, unknown> | null;
};

export function readWhopEvent(payload: string, headers: Headers) {
  const { webhookSecret } = config();
  if (!webhookSecret) throw new Error("WHOP_WEBHOOK_SECRET is missing.");
  const key = Buffer.from(webhookSecret, "utf8").toString("base64");
  return new Webhook(key).verify(payload, Object.fromEntries(headers.entries())) as { type?: string; data?: WhopPayment };
}

// Only a finished payment for our own plan counts: the same business sells other, cheaper things.
export function paidStory(event: { type?: string; data?: WhopPayment }, planId = config().planId) {
  if (event.type !== "payment.succeeded" || !planId) return null;
  const { data } = event;
  const plan = data?.variant_id || data?.plan_id || (typeof data?.plan === "string" ? data.plan : data?.plan?.id);
  const storyId = String(data?.metadata?.story_id || "");
  const paymentId = String(data?.id || "");
  if (plan !== planId || !storyId || !paymentId) return null;
  return { storyId, paymentId };
}
