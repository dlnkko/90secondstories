"use client";

import { useEffect, useRef, useState } from "react";

const SCENES = [
  { text: "Maya was hauling home too many groceries.", image: "/samples/scene-1.webp", alt: "A clay woman sets down heavy grocery bags on the sidewalk while someone watches from his door" },
  { text: "The neighbor she'd never spoken to ran out to help.", image: "/samples/scene-2.webp", alt: "The neighbor takes half of the bags and they look at each other on the front steps" },
  { text: "They ended up at the market together.", image: "/samples/scene-3.webp", alt: "The two of them walk through a colorful street market" },
  { text: "They've been late for everything since.", image: "/samples/scene-4.webp", alt: "They run down a city street side by side" },
];

const DETAILS = [
  { give: "A photo of your dad at 24", get: "His hair, his nose and the jacket he wouldn't take off" },
  { give: "A bus in Chicago, winter of 1962", get: "The coats, the snow and the right kind of bus" },
  { give: "The line your family still repeats", get: "Said out loud, word for word, by the person who said it" },
  { give: "How it really ended", get: "Your ending, not a tidier one" },
];

const STEPS = [
  { title: "Tell us what happened", text: "Write it the way you'd tell a friend, then answer a few short questions. Photos help, but you can skip them." },
  { title: "Meet your characters, free", text: "We draw everyone in your story before you pay. If they don't feel right, you walk away and owe nothing." },
  { title: "Watch it in under 30 minutes", text: "Once you pay, we make the film and email it to you. You can close the page and get on with your day." },
];

const QUESTIONS = [
  { q: "I'm not a good writer. Will that matter?", a: "No. A few plain sentences are enough. You bring what happened, and we turn it into scenes, dialogue and narration." },
  { q: "Will the characters really look like my family?", a: "They'll be animated versions, so think of a good caricature rather than a photograph. A clear photo of each face gets closest. You see every character before you pay." },
  { q: "What if I don't have photos?", a: "Describe the person instead: their age, hair, what they always wore. Plenty of the best stories happened when nobody had a camera out." },
  { q: "Is this a template with our names dropped in?", a: "No. The script, the characters and every scene are made for your story. Nobody else gets the same film." },
  { q: "Is my story big enough for a film?", a: "If your family still tells it, yes. A wrong turn, a bad first date or the day the dog came home all fit nicely in 90 seconds." },
  { q: "Do you use AI?", a: "Yes. AI draws and animates your film from the story and photos you give us. That's how it can cost $39 and be ready the same day." },
  { q: "What happens to my photos?", a: "We use them to make your film, which includes sending them to the AI services that draw and animate it. We don't post them, and your film goes only to the email you give us." },
  { q: "Can I give it as a gift?", a: "Yes. You get a video file you can send, save or play at the party." },
];

const button = "min-h-14 rounded-xl bg-marigold px-8 text-lg font-bold text-ink hover:bg-marigold-dark";
const h2 = "font-display text-[2.5rem] leading-[1.05] text-balance md:text-6xl";
const wide = "mx-auto max-w-[80rem] px-5 md:px-12";

export function SampleFilm() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) video.current?.play().catch(() => undefined);
  }, []);

  return (
    <figure className="relative h-56 overflow-hidden sm:h-80 lg:h-full">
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
        className="absolute inset-0 size-full object-cover object-[50%_14%] lg:object-center"
      />
      <p className="absolute top-3 left-3 rounded-lg bg-pine px-3 py-2 font-bold lg:hidden">90 Second Stories</p>
      <figcaption className="absolute bottom-3 left-3 rounded-lg bg-pine px-3 py-2 text-sm font-semibold lg:bottom-6 lg:left-6 lg:text-base">Sample claymation scene</figcaption>
      <button
        type="button"
        onClick={() => (playing ? video.current?.pause() : video.current?.play())}
        aria-label={playing ? "Pause the sample" : "Play the sample"}
        className="absolute right-3 bottom-3 grid size-11 place-items-center rounded-full bg-pine lg:right-6 lg:bottom-6"
      >
        <svg viewBox="0 0 24 24" className="size-5 fill-current" aria-hidden="true">
          <path d={playing ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M7 4l13 8-13 8z"} />
        </svg>
      </button>
    </figure>
  );
}

export function Sales({ onStart }: { onStart: () => void }) {
  const start = (className = "") => (
    <button type="button" onClick={onStart} className={`${button} ${className}`}>Start my film</button>
  );

  return (
    <>
      {/* One story, sentence by sentence, above the scene it became. */}
      <section className="py-16 md:py-28">
        <div className={wide}>
          <h2 className={`${h2} max-w-3xl`}>You write the sentence. We film the scene.</h2>
        </div>
        <ol className="mx-auto mt-10 flex max-w-[80rem] snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-4 md:mt-16 md:grid md:grid-cols-4 md:gap-6 md:overflow-visible md:px-12">
          {SCENES.map((scene) => (
            <li key={scene.image} className="flex w-[70vw] max-w-72 shrink-0 snap-start flex-col md:w-auto md:max-w-none md:even:translate-y-12">
              <p className="flex min-h-21 items-end text-xl leading-snug font-semibold md:min-h-32 lg:text-2xl lg:leading-snug">{scene.text}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={scene.image} alt={scene.alt} loading="lazy" className="mt-4 aspect-[9/14] w-full rounded-2xl object-cover" />
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-marigold md:mt-8">
        <div className={`${wide} py-16 md:py-28`}>
          <h2 className={`${h2} max-w-4xl`}>Nobody else could order this film.</h2>
          <dl className="mt-10 md:mt-16">
            {DETAILS.map((item) => (
              <div key={item.give} className="grid gap-x-12 gap-y-2 border-t-2 border-ink py-6 md:grid-cols-[1fr_1.5fr] md:py-8">
                <dt className="text-lg md:text-xl">{item.give}</dt>
                <dd className="font-display text-2xl leading-tight text-balance md:text-4xl md:leading-tight">{item.get}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-label="Two looks" className="grid grid-cols-2">
        {[
          { label: "3D animated", image: "/samples/3d-girl.webp", alt: "A 3D animated girl in a yellow sweater holding a red balloon", at: "object-top" },
          { label: "Claymation", image: "/samples/clay-man.webp", alt: "A claymation craftsman in a leather apron", at: "object-top" },
        ].map((look) => (
          <figure key={look.label}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={look.image} alt={look.alt} loading="lazy" className={`aspect-[3/4] w-full object-cover md:aspect-square ${look.at}`} />
            <figcaption className="bg-pine px-5 py-4 font-display text-xl text-white md:px-12 md:py-6 md:text-4xl">{look.label}</figcaption>
          </figure>
        ))}
      </section>

      <section className={`${wide} py-16 md:py-28`}>
        <h2 className={`${h2} max-w-4xl`}>See your characters before you pay.</h2>
        <ol className="mt-10 grid gap-10 md:mt-16 md:grid-cols-3 md:gap-12">
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <span aria-hidden="true" className="grid size-16 place-items-center rounded-full bg-pine font-display text-3xl text-marigold">{index + 1}</span>
              <h3 className="mt-5 text-2xl font-bold">{step.title}</h3>
              <p className="mt-2 text-lg">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* The offer is a cinema ticket: one payment, one film. */}
      <section className="bg-pine [--focus:#fff]">
        <div className="mx-auto max-w-[72rem] px-5 py-16 md:px-12 md:py-28">
          <div className="relative grid rounded-3xl bg-white [--focus:var(--color-ink)] lg:grid-cols-[22rem_1fr]">
            <div className="p-7 md:p-12">
              <p className="text-xl font-bold">One film, one payment</p>
              <p className="mt-3 font-display text-[7rem] leading-none md:text-[9rem]">$39</p>
              <p className="mt-4 text-lg">No subscription. No account.</p>
            </div>
            <div className="relative border-t-4 border-dotted border-pine p-7 md:p-12 lg:border-t-0 lg:border-l-4">
              <span aria-hidden="true" className="absolute -top-5 -left-5 size-9 rounded-full bg-pine lg:-left-[1.25rem]" />
              <span aria-hidden="true" className="absolute -top-5 -right-5 size-9 rounded-full bg-pine lg:top-auto lg:right-auto lg:-bottom-5 lg:-left-[1.25rem]" />
              <ul className="space-y-3 text-lg md:text-xl">
                {["90 seconds of your story, with voices and sound", "Everyone in your story, drawn from your photos or your words", "3D animation or claymation", "In your inbox in under 30 minutes", "Yours to keep, share and give"].map((item) => (
                  <li key={item} className="grid grid-cols-[2rem_1fr]">
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="mt-1 size-5 fill-none stroke-pine stroke-[3.5]"><path d="M4 13l5 5L20 6" /></svg>
                    {item}
                  </li>
                ))}
              </ul>
              <h2 className="mt-9 font-display text-3xl leading-tight md:text-4xl">Don&apos;t like it? Get your $39 back.</h2>
              <p className="mt-2 max-w-prose text-lg">Watch your film first. If it isn&apos;t what you hoped for, tell us and we&apos;ll refund the whole payment.</p>
              {start("mt-7 w-full sm:w-auto")}
            </div>
          </div>
        </div>
      </section>

      <section className={`${wide} grid gap-8 py-16 md:py-28 lg:grid-cols-[1fr_1.7fr] lg:gap-16`}>
        <h2 className={h2}>You might be wondering</h2>
        <div>
          {QUESTIONS.map((item) => (
            <details key={item.q} className="group mb-3 rounded-2xl bg-white">
              <summary className="flex min-h-18 cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 text-lg font-bold md:px-7 md:text-xl [&::-webkit-details-marker]:hidden">
                {item.q}
                <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0 fill-none stroke-current stroke-[3] group-open:rotate-180"><path d="M5 9l7 7 7-7" /></svg>
              </summary>
              <p className="max-w-prose px-5 pb-6 text-lg md:px-7">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="bg-pine text-white [--focus:#fff]">
        <div className={`${wide} grid items-center gap-10 pt-16 pb-36 md:grid-cols-[1.6fr_1fr] md:gap-16 md:pt-24 md:pb-40`}>
          <div>
            <h2 className="font-display text-[2.75rem] leading-[1.03] text-balance md:text-7xl">Somebody in your family tells it better every year.</h2>
            <p className="mt-5 text-xl">Get it on film while they&apos;re still telling it.</p>
            {start("mt-8 w-full sm:w-auto")}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/samples/scene-4.webp" alt="" loading="lazy" className="hidden aspect-[9/13] w-full rounded-2xl object-cover md:block" />
        </div>
      </section>
    </>
  );
}
