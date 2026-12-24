"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getAd, type AdKey } from "@/lib/ads";
import { EXTRA_PERSON_USD, FILM_USD, INCLUDED_PEOPLE, MAX_PEOPLE, PREVIEW_PEOPLE } from "@/lib/price";
import { track } from "./pixel";
import { HeroCast, Sales } from "./sales";
import { nameList, Spinner } from "./spinner";

// The answers stay in this browser until the last step, which sends them to write the story and draw the characters.

// age says how old to draw them, compared with their photo. "both" shows them young and then older, with or without a photo.
type Age = "younger" | "older" | "both";
type Kind = "male" | "female" | "animal";
type Person = { id: number; name: string; kind?: Kind; about: string; photo: string; file?: Blob; age?: Age; years?: string; endYears?: string; photoIs?: "then" | "now" };
const KINDS = [["male", "Man or boy", "man or boy"], ["female", "Woman or girl", "woman or girl"], ["animal", "Pet or animal", "pet or animal"]] as const;
type Style = "pixar" | "claymation";
type Format = "9:16" | "16:9";

const MIN_STORY = 40;
const STARTERS = [
  { label: "My parents", text: "My parents met " },
  { label: "Our dog", text: "We got our dog " },
  { label: "A bad trip", text: "We were supposed to " },
];
const FEELINGS = ["Funny", "Tender", "Adventurous", "Bittersweet"];
const OTHER_FEELING = "Something else";
const STYLES: { id: Style; label: string; text: string; image: string }[] = [
  { id: "pixar", label: "3D animated", text: "Soft light and expressive faces", image: "/samples/3d-cat.webp" },
  { id: "claymation", label: "Claymation", text: "Handmade, with fingerprints in the clay", image: "/samples/clay-cat.webp" },
];
// The icon is the screen the film will fill: x, y, width and height inside a 64 by 64 box.
const FORMATS: { id: Format; label: string; text: string; icon: [number, number, number, number] }[] = [
  { id: "9:16", label: "Vertical", text: "Fills a phone. Best for WhatsApp, Stories and TikTok.", icon: [19, 8, 26, 48] },
  { id: "16:9", label: "Horizontal", text: "Fills a TV or laptop. Best for watching together.", icon: [6, 13, 52, 31] },
];
// Someone who comes from an ad answers its question first. See lib/ads.ts.
const STEPS = ["story", "people", "moment", "place", "details", "heart", "feeling", "style", "format", "review"] as const;
const PHOTO_SIDE = 1600;
// The server takes about 4 MB in one upload, so many photos travel smaller.
const MAX_PHOTOS_BYTES = 3_600_000;
const SMALL_PHOTO_SIDE = 960;

const primary = "min-h-14 rounded-xl bg-marigold px-7 text-lg font-bold text-ink hover:bg-marigold-dark";
const field = "w-full rounded-xl border border-line bg-white px-4 py-3 text-lg placeholder:text-muted";
const choice = "cursor-pointer rounded-xl border-2 border-transparent bg-white has-checked:border-pine has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink";

const option = "flex min-h-12 cursor-pointer items-center justify-center rounded-xl border-2 border-line px-1 text-center font-semibold has-checked:border-pine has-checked:bg-pine has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink";

export function Funnel({ adKey }: { adKey?: AdKey }) {
  const ad = getAd(adKey);
  const steps: readonly ("opening" | (typeof STEPS)[number])[] = ad ? ["opening", ...STEPS] : STEPS;
  const REVIEW = steps.length - 1;
  const QUESTIONS = ad ? REVIEW : REVIEW - 1;
  const [step, setStep] = useState(0);
  // The landing's story box is not counted as a question. An ad's first question is.
  const question = ad ? step + 1 : step;
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [opening, setOpening] = useState("");
  const [story, setStory] = useState("");
  const [people, setPeople] = useState<Person[]>(() => (ad?.cast || [{ name: "" }]).map((person, index) => ({ about: "", photo: "", ...person, id: index + 1 })));
  const [allowed, setAllowed] = useState(false);
  const [moment, setMoment] = useState("");
  const [forWhom, setForWhom] = useState("");
  const [message, setMessage] = useState("");
  const [place, setPlace] = useState("");
  const [when, setWhen] = useState("");
  const [words, setWords] = useState("");
  const [feeling, setFeeling] = useState("");
  const [ownFeeling, setOwnFeeling] = useState("");
  const [style, setStyle] = useState<Style | "">("");
  const [format, setFormat] = useState<Format | "">("");
  const heading = useRef<HTMLHeadingElement>(null);
  const storyBox = useRef<HTMLTextAreaElement>(null);
  const heroForm = useRef<HTMLFormElement>(null);
  const [pastForm, setPastForm] = useState(false);
  const [sending, setSending] = useState(false);
  const name = steps[step];
  const hasPhotos = people.some((person) => person.photo);
  const finalFeeling = feeling === OTHER_FEELING ? ownFeeling.trim() : feeling;

  // A short first answer lives in the field it belongs to, so changing it in either place changes both.
  const firstAnswer = ad?.into === "person" ? people[0].name : ad?.into === "forWhom" ? forWhom : opening;
  const secondQuestion = ad?.then.replace("{name}", people[0].name.trim() || "them") || "";

  function answerFirst(text: string) {
    if (ad?.into === "person") changePerson(people[0].id, { name: text });
    else if (ad?.into === "forWhom") setForWhom(text);
    else setOpening(text);
  }

  // The phone's back gesture goes to the previous question, not out of the page.
  useEffect(() => {
    const back = (event: PopStateEvent) => {
      setError("");
      setEditing(false);
      setStep(Number(event.state?.funnelStep) || 0);
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  // Coming back from the story can show this page exactly as it was left, still sending.
  useEffect(() => {
    const shown = (event: PageTransitionEvent) => { if (event.persisted) setSending(false); };
    window.addEventListener("pageshow", shown);
    return () => window.removeEventListener("pageshow", shown);
  }, []);

  // Once the story box has scrolled away, a bar keeps the way back to it in reach.
  useEffect(() => {
    if (step || !heroForm.current) return;
    const watch = new IntersectionObserver(([entry]) => setPastForm(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    watch.observe(heroForm.current);
    return () => watch.disconnect();
  }, [step]);

  useEffect(() => {
    if (!step && !ad) return;
    window.scrollTo(0, 0);
    if (step) heading.current?.focus();
  }, [step, ad]);

  function go(next: number) {
    setError("");
    window.history.pushState({ ...window.history.state, funnelStep: next }, "");
    setStep(next);
  }

  function problem() {
    if (name === "opening" && !firstAnswer.trim()) return "Type your answer to start. A few words is enough.";
    if (name === "story" && `${opening.trim()} ${story.trim()}`.trim().length < MIN_STORY) return "Tell us a little more. Two or three sentences is enough to start.";
    if (name === "people" && !people.some((person) => person.name.trim())) return "Add at least one name.";
    if (name === "people" && people.some((person) => !person.name.trim() && (person.about.trim() || person.photo))) return "Add a name for everyone you described.";
    if (name === "people") {
      const bare = people.find((person) => person.name.trim() && !person.photo && !person.about.trim());
      if (bare) return `Add a photo of ${bare.name.trim()}, or describe them in a few words.`;
      const unknown = people.find((person) => person.name.trim() && !person.kind);
      if (unknown) return `Tell us if ${unknown.name.trim()} is a man, a woman, or a pet.`;
      if (hasPhotos && !allowed) return "Tick the box to confirm you can use these photos.";
    }
    if (name === "feeling" && !feeling) return "Pick the one that fits best.";
    if (name === "feeling" && !finalFeeling) return "Tell us how it should feel.";
    if (name === "style" && !style) return "Pick a look for your film.";
    if (name === "format" && !format) return "Pick vertical or horizontal.";
    return "";
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const issue = problem();
    if (issue) return setError(issue);
    if (name === "review") return send();
    if (step === 0 && !editing) track("FirstAnswer", { ad: adKey || "home" }, true);
    go(editing && step < REVIEW ? REVIEW : step + 1);
    setEditing(false);
  }

  // Everything the customer told us, as one text the story writer reads.
  function storyText() {
    // An answer to an ad only makes sense next to its question.
    const told = ad
      ? [[ad.ask, firstAnswer], [secondQuestion, story]].filter(([, answer]) => answer.trim()).map(([question, answer]) => `We asked: ${question}\nThey answered: ${answer.trim()}`)
      : [story.trim()];
    const lines = [...told, "", "Main people (use these exact names):"];
    for (const person of cast) lines.push(`- ${person.name.trim()}: ${[kindOf(person), aboutOf(person)].filter(Boolean).join(", ")}`);
    if (moment.trim()) lines.push(`The moment that matters most, the emotional peak of the film: ${moment.trim()}`);
    if (place.trim()) lines.push(`Where: ${place.trim()}`);
    if (when.trim()) lines.push(`When: ${when.trim()}`);
    if (words.trim()) lines.push(`Details to get exactly right (any words in quotes are said exactly like that): ${words.trim()}`);
    if (forWhom.trim()) lines.push(`Who the film is for (not a scene): ${forWhom.trim()}`);
    if (message.trim()) lines.push(`What the film should leave them with (not a scene): ${message.trim()}`);
    lines.push(`The feeling of the film: ${finalFeeling}`);
    return lines.join("\n");
  }

  async function send() {
    setSending(true);
    setError("");
    const form = new FormData();
    form.append("story", storyText());
    form.append("style", style);
    form.append("format", format);
    let photos = 0;
    const files = new Map(cast.flatMap((person) => (person.file ? [[person.id, person.file] as const] : [])));
    if ([...files.values()].reduce((sum, file) => sum + file.size, 0) > MAX_PHOTOS_BYTES) {
      await Promise.all([...files].map(async ([id, file]) => files.set(id, await shrinkPhoto(file, SMALL_PHOTO_SIDE).catch(() => file))));
    }
    const list = cast.map((person) => {
      const entry: { name: string; about: string; kind?: Kind; photo?: number; age?: string; years?: number; twoAges?: { then: number; now: number; photoIs: string } } = { name: person.name.trim(), about: aboutOf(person), kind: person.kind };
      const file = files.get(person.id);
      if (file) {
        form.append("photo", file, `${person.id}.jpg`);
        form.append("photoName", entry.name);
        entry.photo = photos++;
        if (person.age && person.age !== "both") {
          entry.age = person.age;
          if (Number(person.years)) entry.years = Number(person.years);
        }
      }
      if (person.age === "both") entry.twoAges = { then: Number(person.years), now: Number(person.endYears), photoIs: person.photoIs || "now" };
      return entry;
    });
    if (photos && allowed) form.append("photoPermission", "yes");
    form.append("people", JSON.stringify(list));
    const response = await fetch("/api/stories", { method: "POST", body: form }).catch(() => null);
    const body = await response?.json().catch(() => null);
    if (response?.ok && body?.id) {
      if (await charactersDrawn(body.id)) {
        track("Lead", { ad: adKey || "home" });
        // Time for the event to leave before the page does.
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
      // A full load, not the router: DataFast follows the router and would receive the story's private address.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`/story/${body.id}`);
      return;
    }
    setError(body?.error || "We couldn't send your story. Check your connection and try again.");
    setSending(false);
  }

  // From the summary: change one answer and come straight back.
  function edit(target: (typeof steps)[number]) {
    setEditing(true);
    go(steps.indexOf(target));
  }

  function changePerson(id: number, patch: Partial<Person>) {
    setPeople((list) => list.map((person) => (person.id === id ? { ...person, ...patch } : person)));
  }

  function start(text: string) {
    setStory(text);
    requestAnimationFrame(() => {
      storyBox.current?.focus();
      storyBox.current?.setSelectionRange(text.length, text.length);
    });
  }

  function toStory() {
    storyBox.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  const alert = error && <p role="alert" className="mt-4 font-semibold text-alarm">{error}</p>;
  const cast = people.filter((person) => person.name.trim());

  if (name === "story" && !ad) {
    return (
      <main>
        <section className="bg-pine text-white [--focus:#fff] lg:grid lg:min-h-dvh lg:grid-cols-[1.25fr_1fr]">
          <p className="px-5 py-4 font-display text-xl md:px-12 lg:hidden">90 Second Stories</p>
          <div className="lg:order-last"><HeroCast /></div>
          <form ref={heroForm} onSubmit={submit} noValidate className="px-5 pt-6 pb-12 md:px-12 lg:flex lg:flex-col lg:justify-center lg:py-8 xl:pl-[max(3rem,calc(50vw-40rem))]">
            <div className="hidden items-center justify-between gap-6 lg:mb-auto lg:flex">
              <p className="font-display text-xl">90 Second Stories</p>
              <nav aria-label="On this page" className="flex gap-1">
                {[["#how", "How it works"], ["#price", "Price"], ["#questions", "Questions"]].map(([href, label]) => (
                  <a key={href} href={href} className="flex min-h-11 items-center rounded-lg px-3 font-semibold underline-offset-4 hover:underline">{label}</a>
                ))}
              </nav>
            </div>
            <h1 className="font-display text-[2.4rem] leading-[1.02] text-balance sm:text-5xl lg:mt-6 lg:text-[clamp(2.75rem,min(4.6vw,7.6vh),4.5rem)]">The best stories of your life were never filmed.</h1>
            <p className="mt-3 text-lg md:text-xl">Tell us one. We&apos;ll make it a 90-second animated film. <strong className="whitespace-nowrap text-marigold">From ${FILM_USD}.</strong></p>
            <div className="mt-5 rounded-2xl bg-white p-2 text-ink [--focus:var(--color-marigold)]">
              <label htmlFor="story" className="block px-3 pt-2 text-lg font-bold">What happened?</label>
              <textarea
                id="story"
                ref={storyBox}
                rows={3}
                maxLength={5000}
                value={story}
                onChange={(event) => setStory(event.target.value)}
                placeholder="Grandpa got on the wrong bus in 1962, and the only empty seat was next to her…"
                className="block w-full resize-none rounded-xl bg-white px-3 py-2 text-lg placeholder:text-muted"
              />
              {error && <p role="alert" className="px-3 pb-2 font-semibold text-alarm">{error}</p>}
              <div className="mt-1 flex flex-wrap items-center gap-2 [--focus:var(--color-ink)]">
                {!story && STARTERS.map((starter) => (
                  <button key={starter.label} type="button" onClick={() => start(starter.text)} className="min-h-11 flex-1 rounded-xl bg-paper px-2 font-semibold whitespace-nowrap hover:bg-marigold sm:px-3">
                    {starter.label}
                  </button>
                ))}
                <button type="submit" className={`${primary} w-full`}>{editing ? "Save my story" : "Start my film"}</button>
              </div>
            </div>
            <ul className="mt-5 grid gap-x-6 gap-y-2 text-lg sm:grid-cols-2 lg:mb-auto">
              {["See your characters free", "One payment, no subscription", "Ready in under 30 minutes", "Money back if you don't like it"].map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0 fill-none stroke-marigold stroke-[3.5]"><path d="M4 13l5 5L20 6" /></svg>
                  {item}
                </li>
              ))}
            </ul>
          </form>
        </section>
        <Sales onStart={toStory} />
        {pastForm && (
          <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white">
            <div className="mx-auto flex max-w-[80rem] items-center justify-between gap-4 px-5 py-3 md:px-12">
              <p className="leading-snug"><strong>From $39.</strong> Money back if you don&apos;t like it.</p>
              <button type="button" onClick={toStory} className="min-h-12 shrink-0 rounded-xl bg-marigold px-5 font-bold text-ink hover:bg-marigold-dark">Start my film</button>
            </div>
          </div>
        )}
      </main>
    );
  }

  const title = (text: string) => (
    <h1 ref={heading} tabIndex={-1} className="font-display text-[2rem] leading-tight text-balance outline-none md:text-5xl">{text}</h1>
  );

  return (
    <main className="mx-auto max-w-2xl px-5 py-6 md:py-12">
      <div className="mb-8 flex items-center gap-4">
        {step > 0
          ? <button type="button" disabled={sending} onClick={() => window.history.back()} className="-ml-3 min-h-11 px-3 font-semibold underline underline-offset-4 disabled:invisible">Back</button>
          : <p className="flex min-h-11 items-center font-display text-lg leading-none">90 Second Stories</p>}
        {question <= QUESTIONS && (
          <>
            <div aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-white">
              <div className="h-full bg-pine transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(question / QUESTIONS) * 100}%` }} />
            </div>
            <p className="tabular-nums">{question} of {QUESTIONS}</p>
          </>
        )}
      </div>

      <form onSubmit={submit} noValidate>
        {name === "opening" && ad && (
          <>
            {title(ad.ask)}
            <p className="mt-3 text-lg">{ad.promise}</p>
            <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-lg">
              <strong className="rounded-lg bg-pine px-3 py-1 whitespace-nowrap text-marigold">From ${FILM_USD}</strong>
              See your characters free
            </p>
            <label htmlFor="opening" className="mt-6 block text-lg font-semibold">Your answer</label>
            {ad.into ? (
              <input id="opening" value={firstAnswer} maxLength={ad.into === "person" ? 60 : 120} autoComplete="off" onChange={(event) => answerFirst(event.target.value)} placeholder={ad.placeholder} className={`${field} mt-2`} />
            ) : (
              <textarea id="opening" rows={3} maxLength={1000} value={firstAnswer} onChange={(event) => answerFirst(event.target.value)} placeholder={ad.placeholder} className={`${field} mt-2 block`} />
            )}
          </>
        )}

        {name === "story" && ad && (
          <>
            {title(secondQuestion)}
            <p className="mt-3 text-lg">Tell it the way you&apos;d tell a friend. Two or three sentences is enough.</p>
            <label htmlFor="what-happened" className="mt-6 block text-lg font-semibold">The story</label>
            <textarea id="what-happened" rows={5} maxLength={5000} value={story} onChange={(event) => setStory(event.target.value)} placeholder={ad.thenPlaceholder} className={`${field} mt-2 block`} />
          </>
        )}

        {name === "people" && (
          <>
            {title("Who are the main characters?")}
            <p className="mt-3 text-lg">Add up to {INCLUDED_PEOPLE} people or pets. We&apos;ll draw the first 3 for free, so you can see them before you pay.</p>
            <p className="mt-2 text-lg">For each one, add a photo or describe them. Clear faces work best, and other people in the photo are left out. If it&apos;s from another time, we can make them younger or older.</p>
            <ul className="mt-6 space-y-4">
              {people.map((person, index) => (
                <PersonCard
                  key={person.id}
                  person={person}
                  number={index + 1}
                  onChange={(patch) => changePerson(person.id, patch)}
                  onRemove={people.length > 1 ? () => setPeople((list) => list.filter((item) => item.id !== person.id)) : undefined}
                  onError={setError}
                />
              ))}
            </ul>
            {people.length < MAX_PEOPLE && (
              <button
                type="button"
                onClick={() => setPeople((list) => [...list, { id: Math.max(...list.map((item) => item.id)) + 1, name: "", about: "", photo: "" }])}
                className="mt-4 min-h-12 w-full rounded-xl border border-line px-4 text-lg font-semibold hover:bg-white"
              >
                {people.length < INCLUDED_PEOPLE ? "Add someone else" : `Add someone else for $${EXTRA_PERSON_USD} more`}
              </button>
            )}
            {hasPhotos && (
              <div className="mt-6 rounded-xl bg-white p-4">
                <label className="flex cursor-pointer items-start gap-3 text-lg leading-snug font-semibold">
                  <input type="checkbox" checked={allowed} onChange={(event) => { setError(""); setAllowed(event.target.checked); }} className="mt-0.5 size-6 shrink-0 accent-pine" />
                  I have permission to use these photos. If they show a child, I&apos;m their parent or guardian, or I have their permission.
                </label>
                <a href="/privacy" target="_blank" className="mt-2 ml-9 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">How we use your photos</a>
              </div>
            )}
          </>
        )}

        {name === "moment" && (
          <>
            {title("Which moment would you give anything to see again?")}
            <p className="mt-3 text-lg">Close your eyes and go back for a second. Who is there? What do you hear? We&apos;ll build the whole film toward it.</p>
            <label htmlFor="moment" className="mt-6 block text-lg font-semibold">The moment</label>
            <textarea id="moment" rows={5} maxLength={800} value={moment} onChange={(event) => setMoment(event.target.value)} placeholder="The bus reached the last stop and neither of them stood up. She started to laugh." className={`${field} mt-2 block`} />
          </>
        )}

        {name === "heart" && (
          <>
            {title("Who do you want to watch this with?")}
            <p className="mt-3 text-lg">Picture their face when it starts. If they&apos;re no longer here, you can make it for them too.</p>
            <label htmlFor="for-whom" className="mt-6 block text-lg font-semibold">This film is for</label>
            <input id="for-whom" value={forWhom} maxLength={120} onChange={(event) => setForWhom(event.target.value)} placeholder="My mom, for her 70th birthday" className={`${field} mt-2`} />
            <label htmlFor="message" className="mt-5 block text-lg font-semibold">What have you always wanted to tell them?</label>
            <textarea id="message" rows={3} maxLength={400} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="That I still tell this story to my kids, and they ask for it again." className={`${field} mt-2 block`} />
          </>
        )}

        {name === "place" && (
          <>
            {title("Where and when did it happen?")}
            <p className="mt-3 text-lg">It helps us get the streets, the clothes and the cars right. A guess is fine.</p>
            <label htmlFor="place" className="mt-6 block text-lg font-semibold">Where</label>
            <input id="place" value={place} maxLength={120} onChange={(event) => setPlace(event.target.value)} placeholder="A bus in Chicago" className={`${field} mt-2`} />
            <label htmlFor="when" className="mt-5 block text-lg font-semibold">When</label>
            <input id="when" value={when} maxLength={120} onChange={(event) => setWhen(event.target.value)} placeholder="Winter of 1962" className={`${field} mt-2`} />
          </>
        )}

        {name === "details" && (
          <>
            {title("What should we get exactly right?")}
            <p className="mt-3 text-lg">The little things only your family knows: a nickname, something someone always said, the car, the song, the dog&apos;s name. Add as many as you like.</p>
            <label htmlFor="words" className="mt-6 block text-lg font-semibold">The details</label>
            <textarea id="words" rows={5} maxLength={1200} value={words} onChange={(event) => setWords(event.target.value)} placeholder={'She called him "Tommy". The bus was green. Grandpa always said "We\'ll figure it out."'} className={`${field} mt-2 block`} />
          </>
        )}

        {name === "feeling" && (
          <fieldset>
            <legend className="contents">{title("How should it feel?")}</legend>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[...FEELINGS, OTHER_FEELING].map((item) => (
                <label key={item} className={`${choice} flex min-h-16 items-center gap-3 px-5 text-xl ${item === OTHER_FEELING ? "sm:col-span-2" : ""}`}>
                  <input type="radio" name="feeling" value={item} checked={feeling === item} onChange={() => setFeeling(item)} className="size-5 accent-pine outline-none" />
                  {item}
                </label>
              ))}
            </div>
            {feeling === OTHER_FEELING && (
              <>
                <label htmlFor="own-feeling" className="mt-5 block text-lg font-semibold">How should it feel?</label>
                <input id="own-feeling" autoFocus value={ownFeeling} maxLength={120} onChange={(event) => setOwnFeeling(event.target.value)} placeholder="Like an old love song, hopeful at the end" className={`${field} mt-2`} />
              </>
            )}
          </fieldset>
        )}

        {name === "style" && (
          <fieldset>
            <legend className="contents">{title("Pick a look.")}</legend>
            <div className="mt-6 grid grid-cols-2 gap-3 md:gap-5">
              {STYLES.map((item) => (
                <label key={item.id} className={`${choice} overflow-hidden`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.image} alt="" className="aspect-square w-full object-cover" />
                  <span className="flex flex-col items-start gap-2 p-3 sm:flex-row sm:gap-3 md:p-4">
                    <input type="radio" name="style" value={item.id} checked={style === item.id} onChange={() => setStyle(item.id)} className="mt-1 size-5 shrink-0 accent-pine outline-none" />
                    <span>
                      <span className="block text-lg leading-snug font-semibold">{item.label}</span>
                      <span className="block leading-snug">{item.text}</span>
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {name === "format" && (
          <fieldset>
            <legend className="contents">{title("Vertical or horizontal?")}</legend>
            <p className="mt-3 text-lg">Think about where you&apos;ll watch it. We film the whole story in the shape you pick.</p>
            <div className="mt-6 grid grid-cols-2 gap-3 md:gap-5">
              {FORMATS.map((item) => (
                <label key={item.id} className={`${choice} flex flex-col p-3 md:p-4`}>
                  <FormatIcon format={item} />
                  <span className="mt-3 flex flex-col items-start gap-2 sm:flex-row sm:gap-3">
                    <input type="radio" name="format" value={item.id} checked={format === item.id} onChange={() => setFormat(item.id)} className="mt-1 size-5 shrink-0 accent-pine outline-none" />
                    <span>
                      <span className="block text-lg leading-snug font-semibold">{item.label}</span>
                      <span className="block leading-snug">{item.text}</span>
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {name === "review" && (
          <>
            {title("Here's what we'll film.")}
            <dl inert={sending} className="mt-6 divide-y divide-paper rounded-xl bg-white px-5">
              {ad && !ad.into && <Answer label={ad.ask} onEdit={() => edit("opening")}>{opening.trim()}</Answer>}
              <Answer label="Story" onEdit={() => edit("story")}>{story.trim()}</Answer>
              <Answer label="Cast" onEdit={() => edit("people")}>
                <ul className="space-y-3">
                  {cast.map((person) => (
                    <li key={person.id} className="flex items-center gap-3">
                      {person.photo && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={person.photo} alt="" className="size-12 shrink-0 rounded-xl object-cover" />
                      )}
                      <span className="min-w-0 wrap-anywhere"><strong>{person.name.trim()}</strong>, {kindOf(person)}{aboutOf(person) && `, ${aboutOf(person)}`}{agesOf(person)}</span>
                    </li>
                  ))}
                </ul>
              </Answer>
              <Answer label="The moment" onEdit={() => edit("moment")}>{moment.trim() || "We'll find it in your story"}</Answer>
              <Answer label="Setting" onEdit={() => edit("place")}>{[place.trim(), when.trim()].filter(Boolean).join(", ") || "We'll work it out from your story"}</Answer>
              <Answer label="Details" onEdit={() => edit("details")}>{words.trim() || "None"}</Answer>
              <Answer label="For" onEdit={() => edit("heart")}>{[forWhom.trim(), message.trim()].filter(Boolean).join("\n") || "Everyone who loves this story"}</Answer>
              <Answer label="Feeling" onEdit={() => edit("feeling")}>{finalFeeling}</Answer>
              <Answer label="Look" onEdit={() => edit("style")}>{STYLES.find((item) => item.id === style)?.label}</Answer>
              <Answer label="Shape" onEdit={() => edit("format")}>{FORMATS.find((item) => item.id === format)?.label}</Answer>
            </dl>
          </>
        )}

        {alert}
        {name === "review" && (
          <p role="status" className="mt-6 text-lg">
            {sending ? `We're drawing ${nameList(cast.slice(0, PREVIEW_PEOPLE).map((person) => person.name.trim()))}. It usually takes under a minute.` : "Seeing your characters is free. You only pay if you want the film."}
            {!sending && <> Your story and photos go to the AI services that draw them. <a href="/privacy" target="_blank" className="font-semibold underline underline-offset-4">Privacy and cookies</a></>}
          </p>
        )}
        <button type="submit" disabled={sending} aria-busy={sending} className={`${primary} mt-8 flex w-full items-center justify-center gap-3`}>
          {sending && <Spinner />}
          {name === "review"
            ? sending ? "Drawing your characters…" : "Show me my characters"
            : (name === "moment" && !moment.trim()) || (name === "heart" && !forWhom.trim() && !message.trim()) || (name === "details" && !words.trim()) || (name === "place" && !place.trim() && !when.trim())
              ? "Skip this one"
              : "Continue"}
        </button>
        {name === "opening" && !editing && (
          <>
            {/* The ad gave them the idea, but the story can be any other. */}
            {adKey !== "own" && (
              <Link href="/?s=own" className="mt-3 flex min-h-16 items-center justify-between gap-4 rounded-xl border-2 border-pine px-5 py-3 hover:bg-white">
                <span>
                  <span className="block text-lg leading-snug font-bold">Tell a different story</span>
                  <span className="block leading-snug">Start from scratch with any memory</span>
                </span>
                <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0 fill-none stroke-current stroke-[3]"><path d="M9 5l7 7-7 7" /></svg>
              </Link>
            )}
            {/* Room for the cookie question, which covers the bottom of the screen. */}
            <p className="mt-6 pb-32">You get your money back if you don&apos;t like your film. <a href="/privacy" target="_blank" className="font-semibold underline underline-offset-4">Privacy and cookies</a> · <a href="/terms" target="_blank" className="font-semibold underline underline-offset-4">Terms</a></p>
          </>
        )}
      </form>
    </main>
  );
}

// A phone standing up or a TV on its stand, with a play sign on the screen.
function FormatIcon({ format }: { format: (typeof FORMATS)[number] }) {
  const [x, y, width, height] = format.icon;
  const [cx, cy] = [x + width / 2, y + height / 2];
  return (
    <span className="grid aspect-square place-items-center rounded-lg bg-paper">
      <svg viewBox="0 0 64 64" aria-hidden="true" className="w-3/5">
        <rect x={x} y={y} width={width} height={height} rx="4" className="fill-pine" />
        <path d={`M${cx - 4} ${cy - 6}l10 6-10 6z`} className="fill-marigold" />
        {format.id === "9:16"
          ? <path d="M29 12h6" className="stroke-white stroke-2 [stroke-linecap:round]" />
          : <path d="M32 44v7M21 51h22" className="fill-none stroke-pine stroke-[3] [stroke-linecap:round]" />}
      </svg>
    </span>
  );
}

// The customer waits here, on the summary, and lands on finished characters. After four minutes the story page takes over.
// True when the characters are there to be seen.
async function charactersDrawn(id: string) {
  for (const end = Date.now() + 4 * 60_000; Date.now() < end; ) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const response = await fetch(`/api/stories/${id}`).catch(() => null);
    const body = await response?.json().catch(() => null);
    if (!body?.status || body.status === "planning") continue;
    // The pictures are loaded here too, so the next page opens with them in place.
    const pictures = (body.characters as { image: string }[]).filter((character) => character.image).map((character) => {
      const picture = new Image();
      picture.src = character.image;
      return picture.decode().catch(() => undefined);
    });
    await Promise.race([Promise.all(pictures), new Promise((resolve) => setTimeout(resolve, 8000))]);
    return body.status === "preview";
  }
  return false;
}

function kindOf(person: Person) {
  return KINDS.find(([kind]) => kind === person.kind)?.[2] || "";
}

function agesOf(person: Person) {
  const years = Number(person.years) ? person.years : "";
  if (person.age === "both") return `, ${years ? `age ${years}` : "young"} and then ${Number(person.endYears) ? `age ${person.endYears}` : "today"}`;
  return person.photo && person.age ? `, ${person.age} than in the photo${years && `, about ${years}`}` : "";
}

// A person is drawn from their photo or from words, never both.
function aboutOf(person: Person) {
  return person.photo ? "" : person.about.trim();
}

function Answer({ label, onEdit, children }: { label: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[1fr_auto] gap-x-4 py-4">
      <dt className="text-muted">{label}</dt>
      <dd className="col-start-1 text-lg break-words whitespace-pre-line">{children}</dd>
      <dd className="col-start-2 row-span-2 row-start-1">
        <button type="button" onClick={onEdit} aria-label={`Change ${label.toLowerCase()}`} className="-mr-3 min-h-11 px-3 font-semibold underline underline-offset-4">Change</button>
      </dd>
    </div>
  );
}

function AgeField({ id, label, value, placeholder, onChange }: { id: string; label: string; value?: string; placeholder: string; onChange: (value: string) => void }) {
  return (
    <div className="mt-3 flex items-center justify-between gap-3">
      <label htmlFor={id} className="font-semibold">{label} <span className="font-normal text-muted">(optional)</span></label>
      <input id={id} inputMode="numeric" value={value || ""} maxLength={3} autoComplete="off" onChange={(event) => onChange(event.target.value.replace(/\D/g, ""))} placeholder={placeholder} className="w-20 shrink-0 rounded-xl border border-line bg-white px-4 py-2 text-lg placeholder:text-muted" />
    </div>
  );
}

function PersonCard({ person, number, onChange, onRemove, onError }: {
  person: Person;
  number: number;
  onChange: (patch: Partial<Person>) => void;
  onRemove?: () => void;
  onError: (text: string) => void;
}) {
  function pick(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return onError("Use a JPG, PNG or WEBP photo.");
    onError("");
    if (person.photo) URL.revokeObjectURL(person.photo);
    onChange({ photo: URL.createObjectURL(file), file });
    shrinkPhoto(file).then((small) => onChange({ file: small }), () => undefined);
  }

  return (
    <li className="rounded-xl bg-white p-4">
      <div className="grid grid-cols-[6rem_1fr] gap-4">
        <label className="relative grid aspect-[3/4] cursor-pointer place-items-center self-start overflow-hidden rounded-xl border border-dashed border-line text-center font-semibold has-focus-visible:outline-3 has-focus-visible:outline-ink">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label={`Photo of ${person.name.trim() || `person ${number}`}`}
            onChange={(event) => {
              pick(event.target.files?.[0]);
              event.target.value = "";
            }}
            className="sr-only"
          />
          {person.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={person.photo} alt="" className="absolute inset-0 size-full object-cover" />
          ) : (
            <span aria-hidden="true" className="px-2">Add a photo</span>
          )}
        </label>
        <div className="min-w-0">
          <label htmlFor={`name-${person.id}`} className="block font-semibold">Name</label>
          <input id={`name-${person.id}`} value={person.name} maxLength={60} autoComplete="off" onChange={(event) => onChange({ name: event.target.value })} placeholder="Tom" className={`${field} mt-1`} />
          {person.photo ? (
            <>
              <p className="mt-3">
                {person.kind === "animal" && !person.age ? "Just like this photo. We'll draw only your pet, even if someone is holding it." : person.age === "both" ? "Same face at two ages: young, and then years later." : person.age ? `Same face, ${person.age}${person.kind === "animal" ? "" : ", in clothes that fit your story"}.` : "Just like this photo: same face, same age, same clothes. Only they will be drawn."}
              </p>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(person.photo);
                  onChange({ photo: "", file: undefined, ...(person.age === "both" ? {} : { age: undefined, years: "" }) });
                }}
                className="min-h-11 text-left font-semibold underline underline-offset-4"
              >
                Remove the photo and describe them
              </button>
            </>
          ) : (
            <>
              <label htmlFor={`about-${person.id}`} className="mt-3 block font-semibold">No photo? Who they were, and how they looked</label>
              <textarea rows={2} id={`about-${person.id}`} value={person.about} maxLength={200} autoComplete="off" onChange={(event) => onChange({ about: event.target.value })} placeholder="My grandfather, 24, thick mustache" className={`${field} mt-1 block resize-none`} />
            </>
          )}
        </div>
      </div>
      <fieldset className="mt-4">
        <legend className="font-semibold">Who is this?</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {KINDS.map(([kind, label]) => (
            <label key={kind} className={option}>
              <input type="radio" name={`kind-${person.id}`} checked={person.kind === kind} onChange={() => { onError(""); onChange({ kind }); }} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      {person.photo && (
        <fieldset className="mt-4">
          <legend className="font-semibold">How old are they in your story?</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([[undefined, "Same as photo"], ["younger", "Younger"], ["older", "Older"], ["both", "Young, then today"]] as const).map(([age, label]) => (
              <label key={label} className={option}>
                <input type="radio" name={`age-${person.id}`} checked={person.age === age} onChange={() => onChange({ age })} className="sr-only" />
                {label}
              </label>
            ))}
          </div>
          {person.age && person.age !== "both" && <AgeField id={`years-${person.id}`} label="About what age?" value={person.years} placeholder="24" onChange={(years) => onChange({ years })} />}
        </fieldset>
      )}
      {!person.photo && (
        <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
          <input type="checkbox" checked={person.age === "both"} onChange={(event) => onChange({ age: event.target.checked ? "both" : undefined })} className="size-5 shrink-0 accent-pine" />
          Show them young, and then years later
        </label>
      )}
      {person.age === "both" && (
        <>
          <AgeField id={`years-${person.id}`} label="Age when they're young" value={person.years} placeholder="20" onChange={(years) => onChange({ years })} />
          <AgeField id={`end-years-${person.id}`} label="Age years later" value={person.endYears} placeholder="70" onChange={(endYears) => onChange({ endYears })} />
          {person.photo && (
            <fieldset className="mt-3">
              <legend className="font-semibold">In this photo they are</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {([["then", "Young"], ["now", "Older"]] as const).map(([photoIs, label]) => (
                  <label key={label} className={option}>
                    <input type="radio" name={`photo-is-${person.id}`} checked={(person.photoIs || "now") === photoIs} onChange={() => onChange({ photoIs })} className="sr-only" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </>
      )}
      {onRemove && (
        <button type="button" onClick={onRemove} className="mt-2 -mb-2 min-h-11 font-semibold underline underline-offset-4">
          Remove {person.name.trim() || `person ${number}`}
        </button>
      )}
    </li>
  );
}

// Phone photos are several megabytes. A 1600 pixel JPEG keeps the face and is small enough to upload.
async function shrinkPhoto(file: Blob, side = PHOTO_SIDE): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No photo"))), "image/jpeg", 0.88));
}
