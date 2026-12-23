import { slugify } from "./ids";
import { getOrder } from "./orders";
import { findProjectId, getProject } from "./store";
import { isStoryId } from "./story-id";
import { projectDeliveredSrc } from "./video-jobs";

// "/watch/two-soles-for-michifuz-b3abb6da40cf". The code is only the start of the story's id, so the link finds the film and never the buyer's own page.
export function sharePath(story: { id: string; title: string }) {
  const code = story.id.replace(/^story_/, "").replace(/-/g, "").slice(0, 12);
  return `/watch/${story.title.trim() ? slugify(story.title) : "film"}-${code}`;
}

export function shareCode(slug: string) {
  return slug.match(/(?:^|-)([0-9a-f]{12})$/)?.[1] || "";
}

// The finished, paid film behind a shared link.
export async function sharedFilm(slug: string) {
  const code = shareCode(slug);
  if (!code) return null;
  const id = await findProjectId(`story_${code.slice(0, 8)}-${code.slice(8)}-`);
  if (!id || !isStoryId(id)) return null;
  const [project, order] = await Promise.all([getProject(id), getOrder(id)]);
  const src = project && order ? projectDeliveredSrc(project) : "";
  return project && src ? { project, src } : null;
}
