import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { nowIso } from "./ids";
import { createClient, databaseReady } from "./supabase/server";

export type Order = {
  story_id: string;
  payment_id: string;
  paid_at: string;
  started_at: string | null;
  email: string | null;
  emailed_at: string | null;
  alerted_at: string | null;
};

// Without a database (local development only) orders live in one ignored file.
const localFile = () => path.join(process.cwd(), "data", "projects", "orders.local");

function readLocal(): Record<string, Order> {
  if (process.env.NODE_ENV === "production") throw new Error("The database is not configured.");
  try {
    return JSON.parse(readFileSync(localFile(), "utf8")) as Record<string, Order>;
  } catch {
    return {};
  }
}

function writeLocal(order: Order) {
  const all = readLocal();
  all[order.story_id] = order;
  mkdirSync(path.dirname(localFile()), { recursive: true });
  writeFileSync(localFile(), JSON.stringify(all, null, 2), "utf8");
}

export async function getOrder(storyId: string): Promise<Order | null> {
  if (!databaseReady()) return readLocal()[storyId] || null;
  const { data, error } = await (await createClient()).from("orders").select("*").eq("story_id", storyId).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Order) || null;
}

// Whop can deliver the same event more than once, so the first payment wins.
export async function recordPayment(storyId: string, paymentId: string, email: string | null = null) {
  if (!databaseReady()) {
    if (!readLocal()[storyId]) {
      writeLocal({ story_id: storyId, payment_id: paymentId, paid_at: nowIso(), started_at: null, email, emailed_at: null, alerted_at: null });
    }
    return;
  }
  const { error } = await (await createClient())
    .from("orders")
    .upsert({ story_id: storyId, payment_id: paymentId, email }, { onConflict: "story_id", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}

export async function updateOrder(storyId: string, patch: Partial<Pick<Order, "email" | "started_at" | "emailed_at" | "alerted_at">>) {
  if (!databaseReady()) {
    const order = readLocal()[storyId];
    if (order) writeLocal({ ...order, ...patch });
    return;
  }
  const { error } = await (await createClient()).from("orders").update(patch).eq("story_id", storyId);
  if (error) throw new Error(error.message);
}

// True for exactly one caller, so the payment webhook and the worker never both start (and pay for) one film.
export async function claimStart(storyId: string) {
  if (!databaseReady()) {
    const order = readLocal()[storyId];
    if (!order || order.started_at) return false;
    writeLocal({ ...order, started_at: nowIso() });
    return true;
  }
  const { data, error } = await (await createClient())
    .from("orders")
    .update({ started_at: nowIso() })
    .eq("story_id", storyId)
    .is("started_at", null)
    .select("story_id");
  if (error) throw new Error(error.message);
  return Boolean(data?.length);
}

// Paid orders that still need something: a start, the ready email, or an alert to us.
export async function openOrders(): Promise<Order[]> {
  if (!databaseReady()) return Object.values(readLocal()).filter((order) => !order.emailed_at);
  const { data, error } = await (await createClient())
    .from("orders")
    .select("*")
    .is("emailed_at", null)
    .gte("paid_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
    .order("paid_at", { ascending: true })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data || []) as Order[];
}
