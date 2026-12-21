"use client";

import { useEffect, useState } from "react";
import type { publicStory } from "@/lib/stories";

type Story = ReturnType<typeof publicStory>;

const button = "rounded-lg bg-marigold px-6 py-4 text-lg font-semibold text-ink hover:bg-marigold-dark disabled:opacity-60";

export function StoryView({ initial }: { initial: Story }) {
  const [story, setStory] = useState<Story>(initial);
  const sent = story.status === "ready" && story.emailSaved;
  const waiting = !sent && story.status !== "preview_failed";

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(async () => {
      const response = await fetch(`/api/stories/${initial.id}`).catch(() => null);
      if (response?.ok) setStory(await response.json());
    }, 8000);
    return () => clearInterval(timer);
  }, [waiting, initial.id]);

  return (
    <main className="mx-auto min-h-dvh max-w-xl px-6 py-12">
      {story.status === "planning" && <Message title="We're writing your story." text="Your characters will appear right here in about 3 minutes. You can keep this page open, or come back to this link." />}
      {story.status === "preview_failed" && <Message title="We couldn't prepare this story." text="You haven't been charged. Please try again." />}
      {story.status === "preview" && <Preview story={story} />}
      {(story.status === "generating" || (story.status === "ready" && !sent)) && <Generating story={story} onSaved={() => setStory({ ...story, emailSaved: true })} />}
      {story.status === "failed" && (
        <Message title="Your film needs a little more time." text="Something went wrong while making it. We've been told, and your payment is safe." />
      )}
      {sent && <Message title="Your film is on its way to your inbox." text="Open the email to watch and download it. If you don't see it, check your spam folder." />}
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
      {story.characters.map((character, index) => (
        <li key={`${character.name}-${index}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={character.image} alt="" className="aspect-square w-full rounded-lg object-cover" />
          <p className="mt-2 font-display text-lg">{character.name}</p>
        </li>
      ))}
    </ul>
  );
}

function Preview({ story }: { story: Story }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pay() {
    setBusy(true);
    setError("");
    const response = await fetch(`/api/stories/${story.id}/checkout`, { method: "POST" }).catch(() => null);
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
      <h1 className="font-display text-4xl leading-tight">{story.title}</h1>
      <p className="mt-4 text-lg">Meet the cast of your 90-second film.</p>
      <Cast story={story} />
      <button type="button" onClick={pay} disabled={busy} className={`${button} w-full`}>
        {busy ? "Opening checkout…" : "Make my film for $39"}
      </button>
      {error && <p role="alert" className="mt-4 font-semibold text-alarm">{error}</p>}
    </>
  );
}

function Generating({ story, onSaved }: { story: Story; onSaved: () => void }) {
  const ready = story.status === "ready";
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
      <h1 className="font-display text-4xl leading-tight">{ready ? "Your film is ready." : "Your film is being made."}</h1>
      <p className="mt-4 text-lg">
        {ready ? "We deliver it by email." : "It takes less than 30 minutes. We deliver it by email."}
      </p>
      {story.emailSaved ? (
        <p role="status" className="mt-8 text-lg">We&apos;ll email it to you the moment it&apos;s ready. You can close this page.</p>
      ) : (
        <form onSubmit={save} className="mt-8">
          <label htmlFor="email" className="block text-lg">Where should we send it?</label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-2 w-full rounded-lg border border-line bg-white px-4 py-4 text-lg"
          />
          <button type="submit" disabled={busy} className={`${button} mt-4 w-full`}>{busy ? "Saving…" : "Send me my film"}</button>
          {error && <p role="alert" className="mt-4 font-semibold text-alarm">{error}</p>}
        </form>
      )}
      <Cast story={story} />
    </>
  );
}
