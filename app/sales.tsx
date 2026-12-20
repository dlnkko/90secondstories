"use client";

import { useEffect, useRef, useState } from "react";

const DETAILS = [
  { give: "A photo of your dad at 24", get: "A character with his hair, his nose and the jacket he wouldn't take off." },
  { give: "“A bus in Chicago, winter of 1962”", get: "The coats, the snow and the right kind of bus." },
  { give: "The line your family still repeats", get: "Said out loud, word for word, by the person who said it." },
  { give: "How it really ended", get: "Your ending. We don't swap it for a tidier one." },
];

const STEPS = [
  { title: "Tell us what happened", text: "Write it the way you'd tell a friend, then answer a few short questions. Photos help, but you can skip them." },
  { title: "Meet your characters, free", text: "We draw everyone in your story before you pay. If they don't feel right, you walk away and owe nothing." },
  { title: "Watch it in under 30 minutes", text: "Once you pay, we make the film and email it to you. You can close the page and get on with your day." },
];

const QUESTIONS = [
  { q: "I'm not a good writer. Will that matter?", a: "No. A few plain sentences are enough. You bring what happened, and we turn it into scenes, dialogue and narration." },
  { q: "Will the characters really look like my family?", a: "They'll be animated versions, so think of a good caricature rather than a photograph. A clear photo of each face gets closest. You see every character before you pay." },
  { q: "What if I don't have photos?", a: "Describe the person instead: their age, hair, what they always wore. Plenty of the best stories happened before anyone had a camera out." },
  { q: "Is this a template with our names dropped in?", a: "No. The script, the characters and every scene are made for your story. Nobody else gets the same film." },
  { q: "Is my story big enough for a film?", a: "If your family still tells it, yes. A wrong turn, a bad first date or the day the dog came home all fit nicely in 90 seconds." },
  { q: "Do you use AI?", a: "Yes. AI draws and animates your film from the story and photos you give us. That's how it can cost $39 and be ready the same day." },
  { q: "What happens to my photos?", a: "We use them to make your film, which includes sending them to the AI services that draw and animate it. We don't post them, and your film goes only to the email you give us." },
  { q: "Can I give it as a gift?", a: "Yes. You get a video file you can send, save or play at the party." },
];

const cta = "min-h-14 rounded-lg px-7 text-lg font-semibold";
const h2 = "font-display text-[2rem] leading-tight text-balance md:text-5xl";

export function SampleFilm() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) video.current?.play().catch(() => undefined);
  }, []);

  return (
    <figure className="mx-auto w-full max-w-sm">
      <div className="relative">
        <video
          ref={video}
          src="/samples/clay-neighbors.mp4"
          poster="/samples/clay-neighbors.webp"
          muted
          loop
          playsInline
          preload="metadata"
          aria-label="A clay man helps his neighbor carry her groceries, walks with her through a market, and they run down the street together"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          className="aspect-[9/14] w-full rounded-lg bg-ink object-cover"
        />
        <button
          type="button"
          onClick={() => (playing ? video.current?.pause() : video.current?.play())}
          className="absolute right-3 bottom-3 min-h-11 rounded-lg bg-ink px-4 font-semibold text-white"
        >
          {playing ? "Pause" : "Play"}
        </button>
      </div>
      <figcaption className="mt-3">A sample of our claymation: how two neighbors met.</figcaption>
    </figure>
  );
}

export function Sales({ onStart }: { onStart: () => void }) {
  const start = (className: string) => (
    <button type="button" onClick={onStart} className={`${cta} ${className}`}>Start my film</button>
  );

  return (
    <>
      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-5 py-16 md:px-10 md:py-24">
          <h2 className={h2}>Made from things only you know.</h2>
          <dl className="mt-8 border-t border-line md:mt-12">
            {DETAILS.map((item) => (
              <div key={item.give} className="grid gap-1 border-b border-line py-5 md:grid-cols-2 md:gap-10 md:py-7">
                <dt className="text-lg text-muted">{item.give}</dt>
                <dd className="text-xl font-semibold md:text-2xl md:leading-snug">{item.get}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 md:px-10 md:py-24">
        <h2 className={h2}>You see your characters before you pay.</h2>
        <div className="mt-8 grid gap-10 md:mt-12 md:grid-cols-2 md:gap-16">
          <ol className="space-y-8">
            {STEPS.map((step, index) => (
              <li key={step.title} className="grid grid-cols-[2.5rem_1fr]">
                <span aria-hidden="true" className="font-display text-3xl leading-none text-balloon">{index + 1}</span>
                <div>
                  <h3 className="text-xl font-semibold">{step.title}</h3>
                  <p className="mt-1 max-w-prose text-lg">{step.text}</p>
                </div>
              </li>
            ))}
            <li className="list-none">{start("w-full bg-balloon text-white hover:bg-balloon-dark sm:w-auto")}</li>
          </ol>
          <div className="grid grid-cols-2 gap-3 self-start md:gap-5">
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/samples/3d-girl.webp" alt="A 3D animated girl in a yellow sweater holding a red balloon" loading="lazy" className="aspect-[3/4] w-full rounded-lg object-cover" />
              <figcaption className="mt-2">3D animated</figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/samples/clay-man.webp" alt="A claymation craftsman in a leather apron" loading="lazy" className="aspect-[3/4] w-full rounded-lg object-cover" />
              <figcaption className="mt-2">Claymation</figcaption>
            </figure>
          </div>
        </div>
      </section>

      <section className="bg-balloon text-white [--focus:#fff]">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:grid-cols-[auto_1fr] md:gap-20 md:px-10 md:py-24">
          <div>
            <p className="font-display text-8xl leading-none md:text-[10rem]">$39</p>
            <p className="mt-6 text-xl font-semibold">One payment. That&apos;s all of it.</p>
          </div>
          <div>
            <ul className="space-y-3 text-xl">
              <li>A 90-second film of your story, with voices and sound</li>
              <li>Up to five people or pets, drawn as characters</li>
              <li>3D animation or claymation, your choice</li>
              <li>In your inbox in under 30 minutes, yours to keep and share</li>
              <li>No subscription and no account</li>
            </ul>
            <div className="mt-8 border-t border-white/50 pt-6">
              <h2 className="font-display text-3xl">Don&apos;t like it? Get your $39 back.</h2>
              <p className="mt-2 max-w-prose text-lg">Watch your film first. If it isn&apos;t what you hoped for, tell us and we&apos;ll refund the whole payment.</p>
            </div>
            {start("mt-8 w-full bg-white text-balloon-dark hover:bg-backdrop sm:w-auto")}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:grid-cols-[1fr_1.6fr] md:gap-16 md:px-10 md:py-24">
        <h2 className={h2}>Before you start</h2>
        <div className="border-t border-line">
          {QUESTIONS.map((item) => (
            <details key={item.q} className="group border-b border-line">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-xl font-semibold [&::-webkit-details-marker]:hidden">
                {item.q}
                <span aria-hidden="true" className="text-3xl leading-none font-normal text-balloon group-open:rotate-45">+</span>
              </summary>
              <p className="max-w-prose pb-6 text-lg">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="bg-ink text-white [--focus:#fff]">
        <div className="mx-auto max-w-6xl px-5 pt-16 pb-36 md:px-10 md:pt-24 md:pb-40">
          <h2 className="max-w-3xl font-display text-4xl leading-tight text-balance md:text-6xl">Somebody in your family tells it better every year. Get it on film.</h2>
          {start("mt-8 w-full bg-balloon text-white hover:bg-balloon-dark sm:w-auto")}
          <p className="mt-4 text-lg">$39 once. Under 30 minutes. Your money back if you don&apos;t like it.</p>
        </div>
      </section>
    </>
  );
}
