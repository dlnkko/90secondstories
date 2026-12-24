import { runAgent } from "./agent";
import { storeGeneratedFile } from "./assets";
import { dueOffers, sendDueOffer } from "./checkouts";
import { alertOwner, sendStoryReady, sendStoryStarted } from "./email";
import { nowIso } from "./ids";
import { IMAGE_TOO_SMALL, imagePixelCount, MIN_IMAGE_PIXELS } from "./images";
import { claimStart, getOrder, openOrders, updateOrder, type Order } from "./orders";
import { ensureCharacterLooks, leadCharacters, startProduce } from "./pipeline";
import { driveProduce } from "./produce";
import { emptySlot, syncReferenceInclusion } from "./refs";
import { structureScript } from "./script-structure";
import { createId, slugify } from "./ids";
import { drawPreviewCast, drawRestOfCast, photoLooks, previewPeople } from "./preview-cast";
import { filmPrice, MAX_PEOPLE } from "./price";
import { createProject, getProject, resetStoryboard, saveProject } from "./store";
import { ensureStoryBrief } from "./story-brief";
import { sharePath } from "./share";
import { CANONICAL_ORIGIN } from "./site";
import { castNames, twoAgeNames, twoAgesNotes } from "./two-ages";
import type { AspectRatio, Character, Project } from "./types";
import { projectDeliveredSrc } from "./video-jobs";
import { claimProject, planningProjectIds, saveClaimedProject, workerEnabled } from "./worker-db";

// Every film is the same length, whatever the customer writes.
export const STORY_SECONDS = 90;
export const MAX_PHOTOS = MAX_PEOPLE;
const OWNER = "stories";

export type StoryStyle = "pixar" | "claymation";
export type StoryPhoto = { name: string; buffer: Buffer; mime: string };
// A main person from the funnel. photo is the index of their photo, if they sent one.
// age and years say how old to draw them, compared with the photo. twoAges shows them young and then older, and photoIs says which of the two is in the photo.
export type StoryPerson = {
  name: string;
  about: string;
  kind?: Character["kind"];
  photo?: number;
  age?: "younger" | "older";
  years?: number;
  twoAges?: { then?: number; now?: number; photoIs: "then" | "now" };
};

const PHOTO_EXT: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };

export class StoryInputError extends Error {}

// Saves the story, its main people and their photos. Only the preview pictures are made now. The script waits for the payment.
export async function createStory(input: { text: string; style: StoryStyle; aspectRatio: AspectRatio; photos: StoryPhoto[]; people?: StoryPerson[]; photoPermission?: boolean }) {
  const text = input.text.trim();
  if (text.length < 40) throw new StoryInputError("Tell us a little more about what happened.");
  if (text.length > 12_000) throw new StoryInputError("That story is too long.");
  if (input.photos.length > MAX_PHOTOS) throw new StoryInputError(`Add up to ${MAX_PHOTOS} photos.`);
  const people = ((input.people?.length ? input.people : input.photos.map((photo, index) => ({ name: photo.name, about: "", photo: index }))) as StoryPerson[])
    .map((person) => ({ ...person, name: person.name.replace(/\s+/g, " ").trim().slice(0, 60), about: person.photo === undefined ? person.about.replace(/\s+/g, " ").trim().slice(0, 300) : "" }))
    .filter((person) => person.name);
  if (!people.length) throw new StoryInputError("Add at least one person.");
  if (people.length > MAX_PEOPLE) throw new StoryInputError(`Add up to ${MAX_PEOPLE} main people.`);
  for (const photo of input.photos) {
    if (!PHOTO_EXT[photo.mime]) throw new StoryInputError("Use a JPG, PNG or WEBP photo.");
    if ((imagePixelCount(photo.buffer) || 0) < MIN_IMAGE_PIXELS) throw new StoryInputError(IMAGE_TOO_SMALL);
  }

  const project = await createProject(input.style, input.aspectRatio, OWNER);
  project.scriptSource = text;
  project.scriptText = text;
  project.scriptName = "story.txt";
  project.storyMode = "manual";
  project.targetDurationSeconds = STORY_SECONDS;
  project.planStage = "looks";
  // The script names the film after the payment. Until then the page says "Meet your cast".
  project.title = "";
  project.mainPeople = people.map((person) => person.name);
  if (input.photos.length && input.photoPermission) project.photoPermissionAt = new Date().toISOString();
  const slots: string[] = [];
  for (const photo of input.photos) {
    const slot = emptySlot("character");
    const saved = await storeGeneratedFile({
      project,
      buffer: photo.buffer,
      relativeParts: [project.id, "refs", `${slot.id}${PHOTO_EXT[photo.mime]}`],
      contentType: photo.mime,
    });
    slot.label = photo.name.replace(/\s+/g, " ").trim().slice(0, 80) || slot.label;
    slot.originalFileName = saved.fileName;
    slot.originalPublicPath = saved.publicPath;
    if (/^https?:\/\//i.test(saved.publicPath)) slot.originalRemoteUrl = saved.publicPath;
    slot.status = "ready";
    project.references.push(slot);
    slots.push(slot.id);
  }
  project.characters = people.flatMap((person): Character[] => {
    const make = (name: string, more: Partial<Character> = {}): Character => ({
      id: createId("char"),
      name,
      slug: slugify(name),
      description: person.about,
      voiceNotes: "",
      isExtra: false,
      lookConfirmed: false,
      clips: [],
      ...(person.kind ? { kind: person.kind } : {}),
      ...(sourceRefId ? { sourceRefId } : {}),
      ...more,
    });
    const sourceRefId = person.photo === undefined ? undefined : slots[person.photo];
    if (!person.twoAges) return [make(person.name, sourceRefId && person.age ? { photoAge: person.age, photoYears: person.years } : {})];
    const { then, now, photoIs } = person.twoAges;
    const pair = twoAgeNames(person.name);
    project.twoAges = [...(project.twoAges || []), pair];
    const young = make(pair.then, { photoYears: then, shownAs: `${person.name}, ${then ? `age ${then}` : "back then"}` });
    const older = make(pair.now, { photoYears: now, shownAs: `${person.name}, ${now ? `age ${now}` : "today"}` });
    if (!sourceRefId) Object.assign(older, { drawFrom: young.id, photoAge: "older" });
    else if (photoIs === "then") older.photoAge = "older";
    else young.photoAge = "younger";
    return [young, older];
  });
  project.castNames = project.characters.map((character) => character.name);
  syncReferenceInclusion(project);
  await saveProject(project);
  return project;
}

// Each stage is saved when it ends, so a run that is cut short loses one stage and the worker repeats only that.
const NEXT_STAGE = { looks: undefined, script: "reading", reading: "scenes", scenes: "cast", cast: undefined } as const;
const PLAN_LEASE_SECONDS = 290;
const NEW_STAGE_MS = 45_000;
const STAGE_LIMIT_MS = 270_000;
const MAX_STAGE_ATTEMPTS = 3;

// The studio's manual flow, one stage at a time: screenplay, story reading, scenes, then the characters.
async function runStage(project: Project, signal: AbortSignal) {
  if (project.planStage === "looks") {
    await drawPreviewCast(project, signal);
  } else if (project.planStage === "script") {
    project.scriptText = await structureScript(
      `${project.scriptSource || project.scriptText}${photoLooks(project)}${twoAgesNotes(project.twoAges)}`,
      STORY_SECONDS,
      castNames(project),
      project.twoAges,
    );
    project.targetDurationSeconds = STORY_SECONDS;
  } else if (project.planStage === "reading") {
    await ensureStoryBrief(project, signal);
  } else if (project.planStage === "scenes") {
    if (project.scenes.length) {
      // A second try keeps the pictures the customer already approved.
      const cast = project.characters;
      resetStoryboard(project);
      project.characters = cast;
    }
    await runAgent({ project, mode: "plan", fitToDuration: true, onEvent: () => undefined, abortSignal: signal });
  } else {
    await drawRestOfCast(project, signal);
    await ensureCharacterLooks(project, () => undefined, signal);
    if (!looksReady(project)) throw new Error("Couldn't draw every character.");
  }
}

// Prepares the preview for as long as this run allows. The worker calls it again until no stage is left.
export async function planStory(storyId: string) {
  const startedAt = Date.now();
  const leased = workerEnabled();
  const project = leased ? await claimProject(storyId, PLAN_LEASE_SECONDS) : await getProject(storyId);
  if (!project) return;
  const signal = leased ? AbortSignal.timeout(STAGE_LIMIT_MS) : new AbortController().signal;
  try {
    while (project.planStage && (!leased || Date.now() - startedAt < NEW_STAGE_MS)) {
      // Counted before the work, so a run the host kills still counts.
      const attempt = (project.planAttempts || 0) + 1;
      project.planAttempts = attempt;
      if (attempt > MAX_STAGE_ATTEMPTS) {
        project.taskError ||= "This step kept running out of time.";
        delete project.planStage;
        break;
      }
      await saveProject(project);
      try {
        await runStage(project, signal);
        project.planStage = NEXT_STAGE[project.planStage];
        delete project.planAttempts;
        delete project.taskError;
      } catch (error) {
        project.taskError = error instanceof Error ? error.message : String(error);
        console.error("plan failed", project.id, project.planStage, attempt, project.taskError);
        if (attempt >= MAX_STAGE_ATTEMPTS) delete project.planStage;
        break;
      }
    }
  } finally {
    if (leased) await saveClaimedProject(project, 0);
    else await saveProject(project);
  }
}

const drawn = (character: Character) => Boolean(character.portraitRemoteUrl || character.portraitPublicPath);

function looksReady(project: Project) {
  const leads = leadCharacters(project);
  return leads.length > 0 && leads.every(drawn);
}

// The preview shows the first people. The others are drawn after the payment.
export function previewReady(project: Project) {
  const shown = previewPeople(project);
  return project.planStage !== "looks" && shown.length > 0 && shown.every(drawn);
}

// The script, the scenes and the rest of the cast, written after the payment.
function filmPlanned(project: Project) {
  return project.scenes.length > 0 && !project.planStage && looksReady(project);
}

const START_GRACE_MS = 2 * 60 * 1000;
const NO_EMAIL_MS = 30 * 60 * 1000;
// No new render step starts after this, which leaves a slow one (cutting, joining) over three minutes to finish.
const RENDER_BUDGET_MS = 60_000;

async function startPaidStory(storyId: string) {
  if (!(await claimStart(storyId))) return;
  try {
    const project = await getProject(storyId);
    if (!project) throw new Error("The story for this payment is missing.");
    if (project.keepGenerating || projectDeliveredSrc(project)) return;
    if (!project.filmPlanRequested && !previewReady(project)) throw new Error("The story was paid before its preview was ready.");
    if (!filmPlanned(project)) {
      if (!project.filmPlanRequested) {
        // The worker writes the script, the scenes and the rest of the cast, then this starts the film.
        project.filmPlanRequested = true;
        project.planStage = "script";
        delete project.planAttempts;
        delete project.taskError;
        await saveProject(project);
      }
      await updateOrder(storyId, { started_at: null });
      return;
    }
    await startProduce(project);
    await saveProject(project);
  } catch (error) {
    // Nothing was sent to the video provider yet, so the next worker pass may try again.
    await updateOrder(storyId, { started_at: null });
    throw error;
  }
}

// Renders again after a failure, without a second payment.
export async function retryStory(storyId: string) {
  const [order, project] = await Promise.all([getOrder(storyId), getProject(storyId)]);
  if (!order || !project || project.keepGenerating || projectDeliveredSrc(project)) return false;
  if (!filmPlanned(project) && !project.planStage) {
    delete project.filmPlanRequested;
    await saveProject(project);
  }
  await updateOrder(storyId, { started_at: null, alerted_at: null });
  return true;
}

async function warnOwner(order: Order, reason: string) {
  if (order.alerted_at) return;
  console.error("paid story needs attention", order.story_id, reason);
  if (await alertOwner(order.story_id, reason)) await updateOrder(order.story_id, { alerted_at: nowIso() });
}

// A short network or database failure is retried before anyone is warned. Only an error that stays is a real problem.
const RETRY_DELAYS_MS = [5_000, 20_000];

// Tells the buyer the film is being made, as soon as we know their email. It is a courtesy, so a failure never holds the film.
export async function announceStart(storyId: string, retryDelays: number[] = RETRY_DELAYS_MS) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const [order, project] = await Promise.all([getOrder(storyId), getProject(storyId)]);
      // A finished film gets its own email.
      if (!order?.email || order.emailed_at || !project || projectDeliveredSrc(project)) return;
      await sendStoryStarted(order.email, storyId);
      return;
    } catch (error) {
      console.error("start email failed", storyId, attempt + 1, error instanceof Error ? error.message : error);
      if (attempt >= retryDelays.length) return;
      await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
    }
  }
}

// Moves one paid order forward: start the film, advance it, then email its link. Safe to call again at any time.
export async function advanceOrder(storyId: string, retryDelays: number[] = RETRY_DELAYS_MS) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await advanceOnce(storyId);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.error("advance failed", storyId, attempt + 1, reason);
      if (attempt < retryDelays.length) {
        await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
        continue;
      }
      try {
        const order = await getOrder(storyId);
        if (order && !order.emailed_at) await warnOwner(order, reason);
      } catch (failure) {
        console.error("alert failed", storyId, failure);
      }
      return;
    }
  }
}

async function advanceOnce(storyId: string) {
  let order = await getOrder(storyId);
  if (!order) return;
  if (!order.started_at) {
    await startPaidStory(storyId);
    order = (await getOrder(storyId)) || order;
  }
  const planned = await getProject(storyId);
  if (!planned) return;
  if (!filmPlanned(planned) && !planned.keepGenerating && !projectDeliveredSrc(planned)) {
    if (planned.filmPlanRequested && !planned.planStage) await warnOwner(order, planned.taskError || "The script for this film couldn't be written.");
    return;
  }
  const project = (await driveProduce(storyId, RENDER_BUDGET_MS)) || (await getProject(storyId));
  if (!project) return;
  if (projectDeliveredSrc(project)) {
    order = (await getOrder(storyId)) || order;
    if (order.email && !order.emailed_at) {
      if (await sendStoryReady(order.email, storyId)) await updateOrder(storyId, { emailed_at: nowIso() });
    } else if (!order.email && Date.now() - Date.parse(order.paid_at) > NO_EMAIL_MS) {
      await warnOwner(order, "The film is ready but the buyer left no email. Find them in Whop and send the link.");
    }
    return;
  }
  // Between the plan and the first render there is a moment with nothing running. A later pass warns if it stays that way.
  const settled = Boolean(order.started_at) && Date.now() - Date.parse(order.started_at || "") > START_GRACE_MS;
  if (!project.keepGenerating && (project.produceError || settled)) await warnOwner(order, project.produceError || "The film stopped before it was finished.");
}

// Everything unfinished: previews being prepared, films being made, emails to send.
export async function advanceOpenWork() {
  // An offer is a courtesy, so a problem with them never holds a film.
  const noOffers = (error: unknown) => (console.error("offers failed", error instanceof Error ? error.message : error), []);
  const [orders, plans, offers] = await Promise.all([openOrders(), planningProjectIds(), dueOffers().catch(noOffers)]);
  const work = () =>
    Promise.allSettled([
      ...orders.map((order) => advanceOrder(order.story_id)),
      ...plans.map((id) => planStory(id)),
      ...offers.map((offer) => sendDueOffer(offer).catch(noOffers)),
    ]);
  return { count: orders.length + plans.length + offers.length, work };
}

// Only what the customer may see. The script, the prompts and the provider links stay on the server.
// offer is the lower price we emailed them, if we did.
export function publicStory(project: Project, order: Order | null, offer: number | null = null) {
  const regularPrice = filmPrice(project.mainPeople?.length);
  const ready = Boolean(projectDeliveredSrc(project));
  const status = !order
    ? project.taskError && !project.planStage
      ? "preview_failed"
      : previewReady(project)
        ? "preview"
        : "planning"
    : ready
      ? "ready"
      : order.started_at && !project.keepGenerating
        ? "failed"
        : "generating";
  return {
    id: project.id,
    title: project.title,
    aspectRatio: project.aspectRatio,
    status,
    price: offer || regularPrice,
    regularPrice,
    characters: leadCharacters(project).map((character) => ({
      name: character.shownAs || character.name,
      image: character.portraitPublicPath || character.portraitRemoteUrl || "",
    })),
    emailSaved: Boolean(order?.email),
    film: ready ? `/api/stories/${project.id}/download` : "",
    share: ready && order ? `${CANONICAL_ORIGIN}${sharePath(project)}` : "",
  } as const;
}
