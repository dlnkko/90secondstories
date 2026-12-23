import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sharedFilm, sharePath } from "@/lib/share";
import { CANONICAL_ORIGIN } from "@/lib/site";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

const ABOUT = "Watch this 90-second animated film, made from a real story.";

// The title and picture that WhatsApp, iMessage and Facebook show with the link.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const film = await sharedFilm((await params).slug);
  if (!film) return { title: "Film not found", robots: { index: false, follow: false } };
  const title = film.project.title || "A 90-second film";
  return {
    metadataBase: new URL(CANONICAL_ORIGIN),
    title,
    description: ABOUT,
    robots: { index: false, follow: false },
    openGraph: { title, description: ABOUT, url: sharePath(film.project), siteName: "90 Second Stories", type: "website" },
    twitter: { card: "summary_large_image", title, description: ABOUT },
  };
}

export default async function WatchPage({ params }: Props) {
  const film = await sharedFilm((await params).slug);
  if (!film) notFound();
  const path = sharePath(film.project);
  return (
    <main className="mx-auto min-h-dvh max-w-xl px-6 py-12">
      <h1 className="font-display text-4xl leading-tight">{film.project.title || "A 90-second film"}</h1>
      <p className="mt-3 text-lg">A 90-second film made from a real story.</p>
      <video src={`/api${path}#t=0.1`} controls playsInline preload="metadata" className="mt-6 aspect-[9/16] w-full rounded-lg bg-ink" />
      <div className="mt-10 border-t border-line pt-6">
        <p className="text-lg">Have a story like this one?</p>
        <Link href="/" className="mt-3 flex min-h-14 items-center justify-center rounded-lg bg-marigold px-6 text-lg font-semibold text-ink hover:bg-marigold-dark">
          Turn my story into a film
        </Link>
      </div>
    </main>
  );
}
