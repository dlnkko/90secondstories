import { isAbortError } from "./abort";
import { runAgent } from "./agent";
import { storeGeneratedFile } from "./assets";
import { alertOwner, sendStoryReady } from "./email";
import { nowIso } from "./ids";
import { IMAGE_TOO_SMALL, imagePixelCount, MIN_IMAGE_PIXELS } from "./images";
import { claimStart, getOrder, openOrders, updateOrder, type Order } from "./orders";
import { ensureCharacterLooks, leadCharacters, startProduce } from "./pipeline";
import { driveProduce } from "./produce";
import { emptySlot, syncReferenceInclusion } from "./refs";
import { structureScript } from "./script-structure";
import { createProject, getProject, saveProject } from "./store";
import { activeTask } from "./tasks";
import type { Project } from "./types";
import { projectDeliveredSrc } from "./video-jobs";

// Every film is the same length, whatever the customer writes.
export const STORY_SECONDS = 90;
export const MAX_PHOTOS = 5;
const OWNER = "stories";

export type StoryStyle = "pixar" | "claymation";
export type StoryPhoto = { name: string; buffer: Buffer; mime: string };

const PHOTO_EXT: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };

export class StoryInputError extends Error {}

// Saves the story and its photos. Photos are people or pets: this product never has a product to show.
export async function createStory(input: { text: string; style: StoryStyle; photos: StoryPhoto[] }) {
  const text = input.text.trim();
  if (text.length < 40) throw new StoryInputError("Tell us a little more about what happened.");
  if (text.length > 20_000) throw new StoryInputError("That story is too long.");
  if (input.photos.length > MAX_PHOTOS) throw new StoryInputError(`Add up to ${MAX_PHOTOS} photos.`);
  for (const photo of input.photos) {
    if (!PHOTO_EXT[photo.mime]) throw new StoryInputError("Use a JPG, PNG or WEBP photo.");
    if ((imagePixelCount(photo.buffer) || 0) < MIN_IMAGE_PIXELS) throw new StoryInputError(IMAGE_TOO_SMALL);
  }

  const project = await createProject(input.style, "9:16", OWNER);
  project.scriptSource = text;
  project.scriptText = text;
  project.scriptName = "story.txt";
  project.storyMode = "manual";
  project.targetDurationSeconds = STORY_SECONDS;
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
  }
  syncReferenceInclusion(project);
  await saveProject(project);
  return project;
}

// The studio's manual flow: screenplay, story reading, scenes, then the characters in the chosen style.
export async function planStory(project: Project) {
  if (activeTask(project) || project.scenes.length) return project;
  project.pendingTask = { kind: "plan", startedAt: nowIso() };
  delete project.taskError;
  await saveProject(project);
  try {
    project.scriptText = await structureScript(project.scriptSource || project.scriptText);
    project.targetDurationSeconds = STORY_SECONDS;
    await runAgent({ project, mode: "plan", fitToDuration: true, onEvent: () => undefined });
    await ensureCharacterLooks(project, () => undefined);
  } catch (error) {
    project.taskError = isAbortError(error) ? "Stopped." : error instanceof Error ? error.message : String(error);
    console.error("plan failed", project.id, project.taskError);
  } finally {
    delete project.pendingTask;
    await saveProject(project);
  }
  return project;
}

export function previewReady(project: Project) {
  const leads = leadCharacters(project);
  return (
    project.scenes.length > 0 &&
    !activeTask(project) &&
    leads.every((character) => Boolean(character.portraitRemoteUrl || character.portraitPublicPath))
  );
}

const NO_EMAIL_MS = 30 * 60 * 1000;

async function startPaidStory(storyId: string) {
  if (!(await claimStart(storyId))) return;
  try {
    const project = await getProject(storyId);
    if (!project) throw new Error("The story for this payment is missing.");
    if (project.keepGenerating || projectDeliveredSrc(project)) return;
    if (!previewReady(project)) throw new Error("The story was paid before its preview was ready.");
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
  await updateOrder(storyId, { started_at: null, alerted_at: null });
  return true;
}

async function warnOwner(order: Order, reason: string) {
  if (order.alerted_at) return;
  console.error("paid story needs attention", order.story_id, reason);
  await alertOwner(order.story_id, reason);
  await updateOrder(order.story_id, { alerted_at: nowIso() });
}

// Moves one paid order forward: start the film, advance it, then email its link. Safe to call again at any time.
export async function advanceOrder(storyId: string) {
  let order = await getOrder(storyId);
  if (!order) return;
  try {
    if (!order.started_at) {
      await startPaidStory(storyId);
      order = (await getOrder(storyId)) || order;
    }
    const project = (await driveProduce(storyId, 120_000)) || (await getProject(storyId));
    if (!project) return;
    if (projectDeliveredSrc(project)) {
      order = (await getOrder(storyId)) || order;
      if (order.email && !order.emailed_at) {
        await sendStoryReady(order.email, storyId);
        await updateOrder(storyId, { emailed_at: nowIso() });
      } else if (!order.email && Date.now() - Date.parse(order.paid_at) > NO_EMAIL_MS) {
        await warnOwner(order, "The film is ready but the buyer left no email. Find them in Whop and send the link.");
      }
      return;
    }
    if (!project.keepGenerating) await warnOwner(order, project.produceError || "The film stopped before it was finished.");
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    await warnOwner(order, reason).catch((failure) => console.error("alert failed", storyId, failure));
  }
}

export async function advanceOpenOrders() {
  const orders = await openOrders();
  return { count: orders.length, work: () => Promise.allSettled(orders.map((order) => advanceOrder(order.story_id))) };
}

// Only what the customer may see. The script, the prompts and the provider links stay on the server.
export function publicStory(project: Project, order: Order | null) {
  const ready = Boolean(projectDeliveredSrc(project));
  const status = !order
    ? project.taskError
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
    status,
    characters: leadCharacters(project).map((character) => ({
      name: character.name,
      image: character.portraitPublicPath || character.portraitRemoteUrl || "",
    })),
    emailSaved: Boolean(order?.email),
  } as const;
}
