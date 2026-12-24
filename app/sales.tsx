"use client";

import Link from "next/link";
import { askAboutCookies } from "./pixel";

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
  { title: "Meet your characters, free", text: "We draw your first three characters before you pay. If they don't feel right, you walk away and owe nothing." },
  { title: "Watch it in under 30 minutes", text: "Once you pay, we make the film and email it to you. You can close the page and get on with your day." },
];

const QUESTIONS = [
  { q: "I'm not a good writer. Will that matter?", a: "No. A few plain sentences are enough. You bring what happened, and we turn it into scenes, dialogue and narration." },
  { q: "Will the characters really look like my family?", a: "They'll be animated versions, so think of a good caricature rather than a photograph. A clear photo of each face gets closest. You see your first three characters before you pay." },
  { q: "What if I don't have photos?", a: "Describe the person instead: their age, hair, what they always wore. Plenty of the best stories happened when nobody had a camera out." },
  { q: "Is this a template with our names dropped in?", a: "No. The script, the characters and every scene are made for your story. Nobody else gets the same film." },
  { q: "Is my story big enough for a film?", a: "If your family still tells it, yes. A wrong turn, a bad first date or the day the dog came home all fit nicely in 90 seconds." },
  { q: "Do you use AI?", a: "Yes. AI draws and animates your film from the story and photos you give us. That's how it can start at $39 and be ready the same day." },
  { q: "What happens to my photos?", a: "We use them to make your film, which includes sending them to the AI services that draw and animate it. We don't post them, and your film goes only to the email you give us." },
  { q: "Can I give it as a gift?", a: "Yes. You get a video file you can send, save or play at the party." },
];

// Real drawings from our own app. The people in the photos are invented.
const DRAWN = [
  { image: "/samples/tom-3d.webp", alt: "Tom as a 3D animated boy in the same red t-shirt, without the cat", label: "Tom, in 3D" },
  { image: "/samples/michifus-3d.webp", alt: "The gray tabby cat alone as a 3D animated character", label: "Michifus, in 3D" },
  { image: "/samples/michifus-clay.webp", alt: "The same cat as a claymation puppet", label: "Michifus, in clay" },
];
const AGES = [
  { image: "/samples/photo-gaby.webp", alt: "Photo of a smiling woman in her sixties with glasses", label: "Her photo" },
  { image: "/samples/gaby-20.webp", alt: "The same woman drawn at 20, with dark hair", label: "Gaby at 20" },
  { image: "/samples/gaby-today.webp", alt: "The same woman drawn at her age today", label: "Gaby today" },
];

const button = "min-h-14 rounded-xl px-8 text-lg font-bold";
const marigold = "bg-marigold text-ink hover:bg-marigold-dark";
const pine = "bg-pine text-white hover:bg-ink";
const h2 = "font-display text-[2.25rem] leading-[1.05] text-balance sm:text-[2.75rem] lg:text-6xl";
const wide = "mx-auto max-w-[80rem] px-5 md:px-12";
const band = "py-14 md:py-20 lg:py-24";

// The widths each drawing is saved in, so a phone downloads a small one. The widest is the plain file name.
function widths(image: string) {
  const all = image.includes("3d-girl") ? [448, 640, 900] : [448, 640];
  return all.map((width, index) => `${index === all.length - 1 ? image : image.replace(".webp", `-${width}.webp`)} ${width}w`).join(", ");
}

function Picture({ image, alt, label, className = "" }: { image: string; alt: string; label: string; className?: string }) {
  return (
    <figure className={className}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} srcSet={widths(image)} sizes="(min-width: 1024px) 14rem, 30vw" alt={alt} loading="lazy" decoding="async" className="aspect-square w-full rounded-2xl object-cover" />
      <figcaption className="mt-2 leading-snug font-semibold md:text-lg">{label}</figcaption>
    </figure>
  );
}

const HERO = [
  { image: "/samples/gaby-20.webp", alt: "A 3D animated young woman with glasses and a red apron" },
  { image: "/samples/3d-girl.webp", alt: "A 3D animated girl in a yellow sweater holding a red balloon" },
  { image: "/samples/michifus-3d.webp", alt: "A 3D animated gray tabby cat" },
  { image: "/samples/tom-3d.webp", alt: "A 3D animated boy in a red t-shirt" },
];

// A row of faces on a phone, a wall of them beside the story box on a computer.
export function HeroCast() {
  return (
    <div className="grid grid-cols-4 lg:h-full lg:grid-cols-2 lg:grid-rows-2">
      {HERO.map((item) => (
        <div key={item.image} className="relative aspect-[3/4] sm:aspect-square lg:aspect-auto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.image} srcSet={widths(item.image)} sizes="(min-width: 1024px) max(23vw, 50vh), 34vw" alt={item.alt} className="absolute inset-0 size-full object-cover object-top" />
        </div>
      ))}
    </div>
  );
}

export function Sales({ onStart }: { onStart: () => void }) {
  const start = (className = "", label = "Start my film", color = marigold) => (
    <button type="button" onClick={onStart} className={`${button} ${color} ${className}`}>{label}</button>
  );

  return (
    <>
      <section className={`${wide} ${band}`}>
        <h2 className={`${h2} max-w-3xl`}><span className="block">Your photo goes in.</span> <span className="block">A character comes out.</span></h2>
        <div className="mt-8 grid gap-4 md:mt-12 lg:grid-cols-[1fr_1.35fr] lg:gap-6">
          <figure className="relative overflow-hidden rounded-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/samples/photo-tom.webp" alt="Photo of a smiling boy in a red t-shirt holding a gray tabby cat" loading="lazy" className="aspect-[4/3] w-full object-cover object-top lg:absolute lg:inset-0 lg:aspect-auto lg:h-full" />
            <figcaption className="absolute bottom-3 left-3 rounded-lg bg-white px-3 py-2 font-semibold">One photo of Tom and his cat</figcaption>
          </figure>
          <div className="flex flex-col justify-between gap-6 rounded-2xl bg-white p-4 md:p-8">
            <div className="grid grid-cols-3 gap-3 md:gap-5">
              {DRAWN.map((item) => <Picture key={item.label} {...item} />)}
            </div>
            <p className="text-lg md:text-xl">Tell us who&apos;s who, and we draw only them. Choose 3D animation or claymation for the whole film.</p>
          </div>
        </div>
        <div className="mt-4 grid items-center gap-6 rounded-2xl bg-pine p-4 text-white md:p-8 lg:mt-6 lg:grid-cols-[1fr_1.35fr] lg:gap-12">
          <div className="order-last lg:order-none">
            <h3 className="font-display text-3xl leading-tight text-balance lg:text-4xl">Young then, older now, always her.</h3>
            <p className="mt-3 text-lg">Did the story start fifty years ago? One photo is enough to show someone at both ages in the same film.</p>
          </div>
          <div className="grid grid-cols-3 gap-3 md:gap-5">
            {AGES.map((item) => <Picture key={item.label} {...item} />)}
          </div>
        </div>
        <p className="mt-4 text-muted">Sample photos of invented people, drawn by our app.</p>
        {start("mt-8 w-full sm:w-auto", "See my characters free")}
      </section>

      {/* One story, sentence by sentence, above the scene it became. */}
      <section className="overflow-hidden bg-white py-14 md:py-20 lg:py-24">
        <div className={wide}>
          <h2 className={`${h2} max-w-3xl`}>You write the sentence. We film the scene.</h2>
        </div>
        <ol className="mx-auto mt-6 flex max-w-[80rem] snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-4 md:mt-10 md:grid md:grid-cols-4 md:gap-6 md:overflow-visible md:px-12">
          {SCENES.map((scene) => (
            <li key={scene.image} className="flex w-[70vw] max-w-72 shrink-0 snap-start flex-col md:w-auto md:max-w-none lg:even:translate-y-10">
              <p className="flex min-h-21 items-end text-xl leading-snug font-semibold md:min-h-28 md:text-lg md:leading-snug lg:min-h-32 lg:text-2xl lg:leading-snug">{scene.text}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={scene.image} alt={scene.alt} loading="lazy" className="mt-4 aspect-[9/14] w-full rounded-2xl object-cover" />
            </li>
          ))}
        </ol>
        <div className={`${wide} mt-6 md:mt-10 lg:mt-20`}>{start("w-full sm:w-auto", "Write my story")}</div>
      </section>

      <section className="bg-marigold">
        <div className={`${wide} ${band}`}>
          <h2 className={`${h2} max-w-4xl`}>Nobody else could order this film.</h2>
          <dl className="mt-8 grid gap-4 sm:grid-cols-2 md:mt-12 lg:gap-6">
            {DETAILS.map((item) => (
              <div key={item.give} className="rounded-2xl bg-white p-5 md:p-8">
                <dt className="text-lg text-muted">{item.give}</dt>
                <dd className="mt-2 font-display text-2xl leading-tight text-balance lg:text-3xl lg:leading-tight">{item.get}</dd>
              </div>
            ))}
          </dl>
          {start("mt-8 w-full sm:w-auto md:mt-12", "Start my film", pine)}
        </div>
      </section>

      <section id="how" className={`${wide} ${band} scroll-mt-4`}>
        <h2 className={`${h2} max-w-4xl`}>See your characters before you pay.</h2>
        <ol className="mt-8 grid gap-8 md:mt-12 md:grid-cols-3 md:gap-10">
          {STEPS.map((step, index) => (
            <li key={step.title} className="grid grid-cols-[3.5rem_1fr] gap-x-4 md:block">
              <span aria-hidden="true" className="row-span-2 grid size-14 place-items-center rounded-full bg-pine font-display text-2xl text-marigold">{index + 1}</span>
              <h3 className="text-xl leading-snug font-bold md:mt-5 md:text-2xl">{step.title}</h3>
              <p className="mt-2 text-lg">{step.text}</p>
            </li>
          ))}
        </ol>
        {start("mt-10 w-full sm:w-auto md:mt-12", "See my characters free")}
      </section>

      {/* The offer is a cinema ticket: one payment, one film. */}
      <section id="price" className="bg-pine [--focus:#fff]">
        <div className={`mx-auto max-w-[72rem] px-5 md:px-12 ${band}`}>
          <div className="relative grid rounded-3xl bg-white [--focus:var(--color-ink)] lg:grid-cols-[22rem_1fr]">
            <div className="p-6 md:p-12">
              <p className="text-xl font-bold">One film, one payment</p>
              <p className="mt-4 font-display leading-none"><span className="block text-3xl">From</span> <span className="block text-[6rem] sm:text-[7rem] lg:text-[8rem]">$39</span></p>
              <p className="mt-3 text-lg">Up to 6 characters. Each extra one is $5, up to 10.</p>
              <p className="mt-4 text-lg">No subscription. No account.</p>
            </div>
            <div className="relative border-t-4 border-dotted border-pine p-6 md:p-12 lg:border-t-0 lg:border-l-4">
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
              <h2 className="mt-9 font-display text-3xl leading-tight md:text-4xl">Don&apos;t like it? Get your money&nbsp;back.</h2>
              <p className="mt-2 max-w-prose text-lg">Watch your film first. If it isn&apos;t what you hoped for, tell us and we&apos;ll refund the whole payment.</p>
              {start("mt-7 w-full sm:w-auto")}
            </div>
          </div>
        </div>
      </section>

      <section id="questions" className={`${wide} ${band} grid gap-8 lg:grid-cols-[1fr_1.7fr] lg:gap-16`}>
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
          {start("mt-5 w-full sm:w-auto")}
        </div>
      </section>

      <section className="bg-pine text-white [--focus:#fff]">
        <div className={`${wide} grid items-center gap-10 pt-14 pb-36 md:grid-cols-[1.6fr_1fr] md:gap-16 md:pt-20 md:pb-36`}>
          <div>
            <h2 className="font-display text-[2.5rem] leading-[1.03] text-balance md:text-5xl lg:text-7xl">Somebody in your family tells it better every year.</h2>
            <p className="mt-5 text-xl">Get it on film while they&apos;re still telling it.</p>
            {start("mt-8 w-full sm:w-auto")}
            <p className="mt-6 flex flex-wrap gap-x-6">
              <Link href="/privacy" className="flex min-h-11 items-center font-semibold underline underline-offset-4">Privacy and cookies</Link>
              <Link href="/terms" className="flex min-h-11 items-center font-semibold underline underline-offset-4">Terms</Link>
              <button type="button" onClick={askAboutCookies} className="min-h-11 font-semibold underline underline-offset-4">Cookie settings</button>
            </p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/samples/scene-4.webp" alt="" loading="lazy" className="hidden aspect-[9/13] w-full rounded-2xl object-cover md:block" />
        </div>
      </section>
    </>
  );
}
