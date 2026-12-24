import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getOffer } from "@/lib/checkouts";
import { getOrder } from "@/lib/orders";
import { getProject } from "@/lib/store";
import { publicStory } from "@/lib/stories";
import { isStoryId } from "@/lib/story-id";
import { StoryView } from "../story-view";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Thank you", robots: { index: false, follow: false }, referrer: "no-referrer" };

type Query = Record<string, string | string[] | undefined>;

// Where Whop sends people after the checkout. It only shows the outcome. The webhook is what starts the film.
export default async function ThanksPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Query> }) {
  const { id } = await params;
  const query = await searchParams;
  const project = isStoryId(id) ? await getProject(id) : null;
  if (!project) notFound();
  const failed = [query.status, query.checkout_status].flat().some((value) => /^(?:failed|canceled|cancelled|error)$/i.test(value || ""));
  return <StoryView initial={publicStory(project, ...(await Promise.all([getOrder(id), getOffer(id)])))} returned={!failed} />;
}
