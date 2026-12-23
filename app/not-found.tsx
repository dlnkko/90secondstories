import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-5 py-12">
      <h1 className="font-display text-4xl leading-tight">We couldn&apos;t find this page.</h1>
      <p className="mt-4 text-lg">The link may be missing a few letters. Open it again from your email or message.</p>
      <Link href="/" className="mt-8 flex min-h-14 items-center justify-center rounded-xl bg-marigold px-6 text-lg font-bold text-ink hover:bg-marigold-dark">Go to 90 Second Stories</Link>
    </main>
  );
}
