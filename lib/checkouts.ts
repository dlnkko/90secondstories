import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { sendOffer } from "./email";
import { nowIso } from "./ids";
import { getOrder } from "./orders";
import { filmPrice, offerPrice } from "./price";
import { getProject, saveProject } from "./store";
import { createClient, databaseReady } from "./supabase/server";
import type { Project } from "./types";
import { storyCheckout } from "./whop";

// Who opened the payment page, and the one lower price we email them if they don't pay.
export type Checkout = {
  story_id: string;
  email: string;
  opened_at: string;
  offer_usd: number | null;
  offer_sent_at: string | null;
  offer_tries: number;
  stopped_at: string | null;
};

const WAIT_MS = 15 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_TRIES = 5;

// Without a database (local development only) they live in one ignored file.
const localFile = () => path.join(process.cwd(), "data", "projects", "checkouts.local");

function readLocal(): Record<string, Checkout> {
  if (process.env.NODE_ENV === "production") throw new Error("The database is not configured.");
  try {
    return JSON.parse(readFileSync(localFile(), "utf8")) as Record<string, Checkout>;
  } catch {
    return {};
  }
}

export async function saveCheckout(storyId: string, patch: Partial<Omit<Checkout, "story_id">>) {
  if (!databaseReady()) {
    const all = readLocal();
    const empty = { story_id: storyId, email: "", opened_at: nowIso(), offer_usd: null, offer_sent_at: null, offer_tries: 0, stopped_at: null };
    all[storyId] = { ...empty, ...all[storyId], ...patch };
    mkdirSync(path.dirname(localFile()), { recursive: true });
    writeFileSync(localFile(), JSON.stringify(all, null, 2), "utf8");
    return;
  }
  const table = (await createClient()).from("checkouts");
  const { error } = await (patch.email ? table.upsert({ story_id: storyId, ...patch }, { onConflict: "story_id" }) : table.update(patch).eq("story_id", storyId));
  if (error) throw new Error(error.message);
}

async function getCheckout(storyId: string): Promise<Checkout | null> {
  if (!databaseReady()) return readLocal()[storyId] || null;
  const { data, error } = await (await createClient()).from("checkouts").select("*").eq("story_id", storyId).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Checkout) || null;
}

// The lower price we promised for this story, if we did.
export async function getOffer(storyId: string) {
  return (await getCheckout(storyId))?.offer_usd || null;
}

// The rule is the same as offers_due() in the database, which also wakes the worker.
export async function dueOffers(): Promise<Checkout[]> {
  if (!databaseReady()) {
    return Object.values(readLocal()).filter((item) => {
      const age = Date.now() - Date.parse(item.opened_at);
      return !item.offer_sent_at && !item.stopped_at && item.offer_tries < MAX_TRIES && age > WAIT_MS && age < DAY_MS;
    });
  }
  const { data, error } = await (await createClient()).rpc("offers_due");
  if (error) throw new Error(error.message);
  return (data || []) as Checkout[];
}

// One offer per person, whatever number of stories they start, and none after they say stop.
async function emailIsDone(checkout: Checkout) {
  const done = (item: Checkout) => item.story_id !== checkout.story_id && Boolean(item.stopped_at || item.offer_usd);
  if (!databaseReady()) return Object.values(readLocal()).some((item) => item.email === checkout.email && done(item));
  const { data, error } = await (await createClient()).from("checkouts").select("*").eq("email", checkout.email);
  if (error) throw new Error(error.message);
  return (data as Checkout[]).some(done);
}

export async function sendDueOffer(checkout: Checkout) {
  const { story_id: storyId, email } = checkout;
  const [order, project] = await Promise.all([getOrder(storyId), getProject(storyId)]);
  if (order || !project) return;
  if (await emailIsDone(checkout)) return saveCheckout(storyId, { offer_tries: MAX_TRIES });
  const regular = filmPrice(project.mainPeople?.length);
  const price = offerPrice(regular);
  // The price is saved first, so the page already shows it when the email arrives.
  await saveCheckout(storyId, { offer_usd: price, offer_tries: checkout.offer_tries + 1 });
  if (await sendOffer(email, storyId, price, regular)) await saveCheckout(storyId, { offer_sent_at: nowIso() });
}

// Opens the payment page for this story. The plan is saved before anyone pays, so the webhook knows it is the right one.
export async function openCheckout(project: Project, price: number) {
  const { url, planId } = await storyCheckout(project.id, price);
  if (!project.checkoutPlanIds?.includes(planId)) project.checkoutPlanIds = [...(project.checkoutPlanIds || []), planId];
  await saveProject(project);
  return url;
}
