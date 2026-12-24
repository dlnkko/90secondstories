"use client";

import { useEffect, useSyncExternalStore } from "react";

// UK law asks for a yes before an advertising cookie, so nothing of Meta's loads until then.
const KEY = "ad-cookies";
const CHANGED = "ad-cookies-changed";
type Choice = "yes" | "no" | "";

declare global {
  interface Window { fbq?: (...args: unknown[]) => void; datafast?: (goal: string, data?: Record<string, string>) => void }
}

function readChoice(): Choice {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === "yes" || saved === "no" ? saved : "";
  } catch {
    return "no";
  }
}

function choose(choice: Choice) {
  localStorage.setItem(KEY, choice);
  if (choice === "no") {
    window.fbq?.("consent", "revoke");
    // Meta sets its cookies on the whole domain.
    for (const name of ["_fbp", "_fbc"]) {
      for (const domain of ["", `; domain=.${location.hostname}`]) document.cookie = `${name}=; path=/; max-age=0${domain}`;
    }
  }
  if (choice === "yes") window.fbq?.("consent", "grant");
  window.dispatchEvent(new Event(CHANGED));
}

export const askAboutCookies = () => choose("");

function subscribe(update: () => void) {
  window.addEventListener(CHANGED, update);
  return () => window.removeEventListener(CHANGED, update);
}

// DataFast's names for the same events.
const GOALS: Record<string, string> = { FirstAnswer: "first_answer", Lead: "characters_seen" };

// An event on the funnel. The names Meta knows are "Lead" and the like. Ours need custom.
// DataFast has no cookies, so it counts everyone. Meta only gets the people who said yes.
export function track(name: string, data: Record<string, string>, custom = false) {
  if (GOALS[name]) window.datafast?.(GOALS[name], data);
  if (readChoice() === "yes") window.fbq?.(custom ? "trackCustom" : "track", name, data);
}

// An event on a story's private page, sent without its address.
export function trackPayment(event: "InitiateCheckout" | "Purchase", value: number) {
  if (readChoice() !== "yes") return;
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.title = "Measurement";
  frame.src = `/pixel.html?${new URLSearchParams({ event, value: String(value) })}`;
  document.body.append(frame);
}

// A film is one purchase, however many times its thank-you page is opened.
export function trackPurchase(storyId: string, value: number) {
  if (readChoice() !== "yes" || localStorage.getItem(`purchase-${storyId}`)) return;
  localStorage.setItem(`purchase-${storyId}`, "sent");
  trackPayment("Purchase", value);
}

let started = false;

// measure is off on pages that only let people change their choice.
export function Pixel({ measure = true }: { measure?: boolean }) {
  const choice = useSyncExternalStore<Choice | "unknown">(subscribe, readChoice, () => "unknown");

  useEffect(() => {
    if (!measure || choice !== "yes" || started) return;
    started = true;
    const script = document.createElement("script");
    script.src = "/pixel.js";
    script.onload = () => window.fbq?.("track", "PageView");
    document.head.append(script);
  }, [choice, measure]);

  if (choice) return null;
  return (
    <section aria-label="Cookies" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white text-ink">
      <div className="mx-auto flex max-w-[80rem] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3 md:px-12">
        <p className="leading-snug">Do you accept cookies? <a href="/privacy#cookies" target="_blank" className="font-semibold underline underline-offset-4">What they&apos;re for</a></p>
        <div className="grid w-full grid-cols-2 gap-2 sm:w-auto">
          {([["no", "No, thanks"], ["yes", "Accept"]] as const).map(([value, label]) => (
            <button key={value} type="button" onClick={() => choose(value)} className="min-h-11 rounded-xl border-2 border-pine px-4 font-semibold hover:bg-pine hover:text-white">{label}</button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CookieSettings() {
  return <button type="button" onClick={askAboutCookies} className="min-h-12 rounded-xl border-2 border-pine px-5 font-semibold hover:bg-pine hover:text-white">Change my cookie choice</button>;
}
