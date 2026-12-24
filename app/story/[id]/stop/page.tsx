import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isStoryId } from "@/lib/story-id";

export const metadata: Metadata = { title: "Email offers", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function StopPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> }) {
  const { id } = await params;
  if (!isStoryId(id)) notFound();
  const { done } = await searchParams;
  return (
    <main className="mx-auto min-h-dvh max-w-xl px-6 py-12">
      <h1 className="font-display text-4xl leading-tight">{done ? "Done. No more offers." : "Stop emails with offers?"}</h1>
      <p className="mt-4 text-lg">{done ? "If you buy a film, we'll still email you when it's ready." : "We'll only email you about a film you buy."}</p>
      {!done && (
        <form method="post" action={`/api/stories/${id}/stop`}>
          <button type="submit" className="mt-6 min-h-14 w-full rounded-lg bg-marigold px-6 text-lg font-semibold text-ink hover:bg-marigold-dark">Stop offers</button>
        </form>
      )}
    </main>
  );
}
