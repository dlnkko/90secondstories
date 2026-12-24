"use client";

import { useEffect, useRef, useState } from "react";
import { trackPayment, trackPurchase } from "@/app/pixel";
import { nameList, Spinner } from "@/app/spinner";
import { OFFER_PERCENT } from "@/lib/price";
import { CONTACT } from "@/lib/site";
import type { publicStory } from "@/lib/stories";

type Story = ReturnType<typeof publicStory>;

// Whop tells us about a payment a few seconds after it sends the buyer back.
const CONFIRM_MS = 120_000;
const button = "rounded-lg bg-marigold px-6 py-4 text-lg font-semibold text-ink hover:bg-marigold-dark disabled:opacity-60";

// returned: they come back from the checkout, so they never see the payment form again while we wait to hear of it.
export function StoryView({ initial, returned = false }: { initial: Story; returned?: boolean }) {
  const [story, setStory] = useState<Story>(initial);
  const [late, setLate] = useState(false);
  const unpaid = ["preview", "planning", "preview_failed"].includes(story.status);
  const confirming = returned && unpaid;
  const waiting = confirming || !["ready", "preview", "preview_failed"].includes(story.status);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(async () => {
      const response = await fetch(`/api/stories/${initial.id}`).catch(() => null);
      if (response?.ok) setStory(await response.json());
    }, unpaid ? 3000 : 8000);
    return () => clearInterval(timer);
  }, [waiting, initial.id, unpaid]);

  // Only once Whop has confirmed the payment, not just because they came back.
  const paid = returned && !unpaid;
  useEffect(() => {
    if (paid) trackPurchase(initial.id, initial.price);
  }, [paid, initial.id, initial.price]);

  useEffect(() => {
    if (!confirming) return;
    const timer = setTimeout(() => setLate(true), CONFIRM_MS);
    return () => clearTimeout(timer);
  }, [confirming]);

  // Someone who paid in another tab and comes back to the preview must not be asked to pay twice.
  useEffect(() => {
    if (story.status !== "preview") return;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      const response = await fetch(`/api/stories/${initial.id}`).catch(() => null);
      if (response?.ok) setStory(await response.json());
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [initial.id, story.status]);

  return (
    <main className={`mx-auto min-h-dvh px-6 py-12 ${story.status === "ready" && story.aspectRatio === "16:9" ? "max-w-3xl" : "max-w-xl"}`}>
      {confirming && <Confirming story={story} late={late} />}
      {!confirming && story.status === "planning" && <p role="status" className="flex min-h-[60dvh] items-center justify-center gap-3 text-lg font-semibold"><Spinner />Drawing your characters…</p>}
      {!confirming && story.status === "preview_failed" && <Message title="We couldn't prepare this story." text="You haven't been charged. Please try again." />}
      {!confirming && story.status === "preview" && <Preview story={story} />}
      {story.status === "generating" && <Generating story={story} onSaved={() => setStory({ ...story, emailSaved: true })} />}
      {story.status === "ready" && <Film story={story} />}
      {story.status === "failed" && (
        <Message title="Your film needs a little more time." text="Something went wrong while making it. We've been told, and your payment is safe." />
      )}
      {(confirming || !unpaid) && <Contact story={story} />}
    </main>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div role="status">
      <h1 className="font-display text-4xl leading-tight">{title}</h1>
      <p className="mt-4 text-lg">{text}</p>
    </div>
  );
}

function Confirming({ story, late }: { story: Story; late: boolean }) {
  if (late) {
    return (
      <>
        <Message title="We haven't received your payment yet." text="If you paid, it can take a few more minutes, and this page will update on its own. You don't need to pay again." />
        <p className="mt-4 text-lg">
          If the payment didn&apos;t go through, <a href={`/story/${story.id}`} className="font-semibold underline underline-offset-4">go back and try again</a>.
        </p>
      </>
    );
  }
  return (
    <>
      <h1 className="font-display text-4xl leading-tight">Thank you!</h1>
      <p className="mt-4 text-lg">We&apos;ll send your film to your email as soon as it&apos;s ready.</p>
      <p role="status" className="mt-8 flex items-center gap-3 text-lg font-semibold"><Spinner />Confirming your payment…</p>
      <Cast story={story} />
    </>
  );
}

function Cast({ story }: { story: Story }) {
  return (
    <ul className="my-8 grid grid-cols-2 gap-4">
      {story.characters.filter((character) => character.image).map((character, index) => (
        <li key={`${character.name}-${index}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={character.image} alt="" className="aspect-square w-full rounded-lg object-cover" />
          <p className="mt-2 font-display text-lg">{character.name}</p>
        </li>
      ))}
    </ul>
  );
}

function EmailField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <>
      <label htmlFor="email" className="block text-lg font-semibold">{label}</label>
      <input
        id="email"
        type="email"
        required
        autoComplete="email"
        placeholder="you@example.com"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-lg border border-line bg-white px-4 py-4 text-lg placeholder:text-muted"
      />
    </>
  );
}

function Preview({ story }: { story: Story }) {
  const [email, setEmail] = useState("");
  const [noOffers, setNoOffers] = useState(false);
  const confirm = useRef<HTMLDialogElement>(null);
  const later = story.characters.filter((character) => !character.image).map((character) => character.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pay() {
    confirm.current?.close();
    setBusy(true);
    setError("");
    trackPayment("InitiateCheckout", story.price);
    const response = await fetch(`/api/stories/${story.id}/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, noOffers }),
    }).catch(() => null);
    const body = await response?.json().catch(() => null);
    if (body?.url) {
      window.location.assign(body.url);
      return;
    }
    setError(body?.error || "Checkout isn't available right now. Please try again.");
    setBusy(false);
  }

  return (
    <>
      <h1 className="font-display text-4xl leading-tight">{story.title || "Meet your cast"}</h1>
      <p className="mt-4 text-lg">{later.length ? "Here are the first characters of your 90-second film." : "These are the main characters of your 90-second film. Everyone else in your story will be in it too."}</p>
      <Cast story={story} />
      {later.length > 0 && <p className="mb-8 text-lg">We&apos;ll draw {nameList(later)} once you order. They&apos;ll be in your film too.</p>}
      {story.price < story.regularPrice && (
        <p className="mb-8 rounded-xl bg-white p-4 text-lg">
          <strong>{OFFER_PERCENT}% off your film: US${story.price}</strong> instead of <s>US${story.regularPrice}</s>
        </p>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          confirm.current?.showModal();
        }}
      >
        <EmailField label="Where should we send your film?" value={email} onChange={setEmail} />
        {story.price === story.regularPrice && (
          <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" checked={noOffers} onChange={(event) => setNoOffers(event.target.checked)} className="size-5 shrink-0 accent-pine" />
            Don&apos;t email me an offer if I don&apos;t finish my order
          </label>
        )}
        <button type="submit" disabled={busy} className={`${button} mt-4 flex w-full items-center justify-center gap-4`}>
          {busy ? "Opening checkout…" : (
            <>
              Bring my story to life!
              <span className="border-l-2 border-ink/30 pl-4 whitespace-nowrap">
                {story.price < story.regularPrice && <><s className="text-base font-normal">${story.regularPrice}</s> </>}
                ${story.price}
              </span>
            </>
          )}
        </button>
        {error && <p role="alert" className="mt-4 font-semibold text-alarm">{error}</p>}
        <p className="mt-4">By paying, you accept our <a href="/terms" target="_blank" className="font-semibold underline underline-offset-4">terms</a> and ask us to start making your film right away.</p>
      </form>
      <dialog ref={confirm} aria-labelledby="confirm-title" className="m-auto w-[min(28rem,calc(100%-2.5rem))] rounded-2xl bg-white p-6 text-ink backdrop:bg-ink/60">
        <h2 id="confirm-title" className="font-display text-2xl leading-tight">Is this email right?</h2>
        <p className="mt-4 text-xl font-semibold break-words">{email.trim()}</p>
        <p className="mt-2 text-lg">We&apos;ll send your film here.</p>
        <button type="button" onClick={pay} className={`${button} mt-6 w-full`}>Yes, that&apos;s right</button>
        <button
          type="button"
          onClick={() => {
            confirm.current?.close();
            document.getElementById("email")?.focus();
          }}
          className="mt-2 min-h-12 w-full text-lg font-semibold underline underline-offset-4"
        >
          Change it
        </button>
      </dialog>
    </>
  );
}

// Shown on every screen after the payment. The story id in the subject tells us which film it is.
function Contact({ story }: { story: Story }) {
  return (
    <div className="mt-10 border-t border-line pt-6">
      <p className="text-lg">Is there a problem with your film? Write to us and we&apos;ll help you.</p>
      <a
        href={`mailto:${CONTACT}?subject=${encodeURIComponent(`Help with my film (${story.id})`)}`}
        className="mt-3 flex min-h-14 items-center justify-center rounded-lg border border-line px-6 text-lg font-semibold hover:bg-white"
      >
        Contact us
      </a>
      <p className="mt-3 text-center text-lg break-words">{CONTACT}</p>
    </div>
  );
}

function Film({ story }: { story: Story }) {
  const [shared, setShared] = useState<"" | "copied" | "manual">("");

  // A phone opens its own share menu. A computer copies the link.
  async function share() {
    if (window.matchMedia("(pointer: coarse)").matches && navigator.share) {
      try {
        await navigator.share({ title: story.title, url: story.share });
        return;
      } catch (failure) {
        if ((failure as Error)?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(story.share);
      setShared("copied");
    } catch {
      setShared("manual");
    }
  }

  return (
    <>
      <h1 className="font-display text-4xl leading-tight">{story.title}</h1>
      <video src={`${story.film}#t=0.1`} controls playsInline preload="metadata" className={`mt-6 w-full rounded-lg bg-ink ${story.aspectRatio === "16:9" ? "aspect-video" : "aspect-[9/16]"}`} />
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <a href={`${story.film}?save=1`} download className={`${button} text-center`}>Download</a>
        <button type="button" onClick={share} className="rounded-lg border-2 border-ink px-6 py-4 text-lg font-semibold hover:bg-white">Share link</button>
      </div>
      <p role="status" className="mt-3 text-lg break-words">
        {shared === "copied" && <><strong>Link copied.</strong> Paste it in a message: {story.share}</>}
        {shared === "manual" && <>Copy this link: <span className="font-semibold select-all">{story.share}</span></>}
      </p>
      <p className="mt-3 text-muted">On iPhone, the download goes to the Files app, in Downloads.</p>
      <p className="mt-6 text-lg">Anyone with the share link can watch your film. This page is only for you.</p>
    </>
  );
}

function Generating({ story, onSaved }: { story: Story; onSaved: () => void }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const response = await fetch(`/api/stories/${story.id}/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    }).catch(() => null);
    if (response?.ok) onSaved();
    else setError((await response?.json().catch(() => null))?.error || "Couldn't save your email. Please try again.");
    setBusy(false);
  }

  return (
    <>
      <h1 className="font-display text-4xl leading-tight">Thank you!</h1>
      <p className="mt-4 text-xl font-semibold">Your film is being made right now.</p>
      {story.emailSaved ? (
        <p role="status" className="mt-2 text-lg">We&apos;ll send it to your email when it&apos;s ready, usually in less than 30 minutes. You can close this page. If you don&apos;t see our email, check your spam folder.</p>
      ) : (
        <form onSubmit={save} className="mt-8">
          <EmailField label="Where should we send it?" value={email} onChange={setEmail} />
          <button type="submit" disabled={busy} className={`${button} mt-4 w-full`}>{busy ? "Saving…" : "Send me my film"}</button>
          {error && <p role="alert" className="mt-4 font-semibold text-alarm">{error}</p>}
        </form>
      )}
      <Cast story={story} />
    </>
  );
}
