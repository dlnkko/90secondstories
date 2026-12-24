import { WhopClient } from "@whop/sdk";
import { Webhook } from "standardwebhooks";
import { FILM_USD, filmPrice } from "./price";
import { CANONICAL_ORIGIN } from "./site";

function config() {
  return {
    apiKey: process.env.WHOP_API_KEY || "",
    webhookSecret: process.env.WHOP_WEBHOOK_SECRET || "",
    companyId: process.env.WHOP_COMPANY_ID || "",
    planId: process.env.WHOP_PLAN_ID || "",
    productId: process.env.WHOP_PRODUCT_ID || "prod_UGm5WoL0rFxKY",
  };
}

// The payment link, carrying the story it pays for and returning to its thank-you page. Extra people need a plan with their own price, which Whop creates once and then finds again.
export async function storyCheckout(storyId: string, price: number) {
  const { apiKey, companyId, planId, productId } = config();
  if (!apiKey || !companyId || !planId) throw new Error("Whop is not configured.");
  const session = await new WhopClient({ token: apiKey }).checkoutConfigurations.create({
    account_id: companyId,
    ...(price === FILM_USD
      ? { variant_id: planId }
      : {
          variant: {
            account_id: companyId,
            product_id: productId,
            billing_type: "one_time" as const,
            release_method: "buy_now" as const,
            visibility: "hidden" as const,
            currency: "usd",
            initial_price: price,
            renewal_price: 0,
            unlimited_stock: true,
          },
        }),
    metadata: { story_id: storyId },
    redirect_url: `${CANONICAL_ORIGIN}/story/${storyId}/thanks`,
  });
  if (!session.purchase_url) throw new Error("Whop returned no payment link.");
  const plan = session.variant;
  if (price !== FILM_USD && (!plan?.id || plan.initial_price !== price)) throw new Error("Whop returned another price.");
  return { url: session.purchase_url, planId: plan?.id || planId };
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

// A finished payment that names a story, and the plan it paid.
export function storyPayment(event: { type?: string; data?: WhopPayment }) {
  if (event.type !== "payment.succeeded") return null;
  const { data } = event;
  const plan = data?.variant_id || data?.plan_id || (typeof data?.plan === "string" ? data.plan : data?.plan?.id);
  const storyId = String(data?.metadata?.story_id || "");
  const paymentId = String(data?.id || "");
  return plan && storyId && paymentId ? { storyId, paymentId, plan } : null;
}

// Only a plan opened for this story counts: the same business sells other, cheaper things, and a story with extra people costs more than the standard plan.
// A plan we opened for it may cost less than usual, when we emailed an offer.
export function planPaysFor(plan: string, story: { mainPeople?: string[]; checkoutPlanIds?: string[] }, planId = config().planId) {
  if (plan && story.checkoutPlanIds?.includes(plan)) return true;
  return filmPrice(story.mainPeople?.length) === FILM_USD && Boolean(planId) && plan === planId;
}
