import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getOffer } from "@/lib/checkouts";
import { getOrder } from "@/lib/orders";
import { getProject } from "@/lib/store";
import { publicStory } from "@/lib/stories";
import { isStoryId } from "@/lib/story-id";
import { StoryView } from "./story-view";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your story", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = isStoryId(id) ? await getProject(id) : null;
  if (!project) notFound();
  return <StoryView initial={publicStory(project, ...(await Promise.all([getOrder(id), getOffer(id)])))} />;
}
