"use client";

import { useEffect, useState } from "react";
import { nameList, Spinner } from "@/app/spinner";
import type { publicStory } from "@/lib/stories";

type Story = ReturnType<typeof publicStory>;

const button = "rounded-lg bg-marigold px-6 py-4 text-lg font-semibold text-ink hover:bg-marigold-dark disabled:opacity-60";

export function StoryView({ initial }: { initial: Story }) {
  const [story, setStory] = useState<Story>(initial);
  const waiting = !["ready", "preview", "preview_failed"].includes(story.status);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(async () => {
      const response = await fetch(`/api/stories/${initial.id}`).catch(() => null);
      if (response?.ok) setStory(await response.json());
    }, story.status === "planning" ? 3000 : 8000);
    return () => clearInterval(timer);
  }, [waiting, initial.id, story.status]);

  return (
    <main className="mx-auto min-h-dvh max-w-xl px-6 py-12">
      {story.status === "planning" && <p role="status" className="flex min-h-[60dvh] items-center justify-center gap-3 text-lg font-semibold"><Spinner />Drawing your characters…</p>}
      {story.status === "preview_failed" && <Message title="We couldn't prepare this story." text="You haven't been charged. Please try again." />}
      {story.status === "preview" && <Preview story={story} />}
      {story.status === "generating" && <Generating story={story} onSaved={() => setStory({ ...story, emailSaved: true })} />}
      {story.status === "ready" && <Film story={story} />}
      {story.status === "failed" && (
        <Message title="Your film needs a little more time." text="Something went wrong while making it. We've been told, and your payment is safe." />
      )}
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
  const later = story.characters.filter((character) => !character.image).map((character) => character.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pay(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const response = await fetch(`/api/stories/${story.id}/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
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
      <form onSubmit={pay}>
        <EmailField label="Where should we send your film?" value={email} onChange={setEmail} />
        <button type="submit" disabled={busy} className={`${button} mt-4 w-full`}>
          {busy ? "Opening checkout…" : "Bring my story to life!"}
        </button>
        {error && <p role="alert" className="mt-4 font-semibold text-alarm">{error}</p>}
      </form>
    </>
  );
}

// On a phone, the share sheet's "Save Video" puts the film straight into the photo gallery. Elsewhere it downloads.
function Film({ story }: { story: Story }) {
  const [saving, setSaving] = useState(false);
  const name = `${story.title || "My film"}.mp4`;

  async function save() {
    setSaving(true);
    try {
      const response = await fetch(story.film);
      if (!response.ok) throw new Error("download");
      const file = new File([await response.blob()], name, { type: "video/mp4" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: story.title });
      } else {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(file);
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
      }
    } catch (failure) {
      if ((failure as Error)?.name !== "AbortError") window.location.assign(`${story.film}?save=1`);
    }
    setSaving(false);
  }

  return (
    <>
      <h1 className="font-display text-4xl leading-tight">{story.title}</h1>
      <video src={story.film} controls playsInline preload="metadata" className="mt-6 aspect-[9/16] w-full rounded-lg bg-ink" />
      <button type="button" onClick={save} disabled={saving} className={`${button} mt-6 w-full`}>
        {saving ? "Getting your film…" : "Save to my phone"}
      </button>
      <p className="mt-3 text-muted">On iPhone, choose &ldquo;Save Video&rdquo; to keep it in Photos.</p>
      <p className="mt-6 text-lg">This page is private. Keep the link, or share it with the people who were there.</p>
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
      <h1 className="font-display text-4xl leading-tight">Your film is being made.</h1>
      <p className="mt-4 text-lg">
        It takes less than 30 minutes. We&apos;ll email you the link, and it will also play right here.
      </p>
      {story.emailSaved ? (
        <p role="status" className="mt-8 text-lg">We&apos;ll email it to you the moment it&apos;s ready. You can close this page.</p>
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
