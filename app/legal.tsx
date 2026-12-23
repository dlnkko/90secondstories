import Link from "next/link";
import { CONTACT, OWNER_NAME } from "@/lib/site";

// Shared by the privacy page and the terms.

export const legalLink = "font-semibold underline underline-offset-4 wrap-anywhere";

export function ContactEmail({ subject }: { subject: string }) {
  return <a href={`mailto:${CONTACT}?subject=${encodeURIComponent(subject)}`} className={legalLink}>{CONTACT}</a>;
}

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-5 pt-6 pb-40 md:pt-12">
      <Link href="/" className="inline-flex min-h-11 items-center font-display text-xl">90 Second Stories</Link>
      <h1 className="mt-6 font-display text-[2.4rem] leading-tight text-balance md:text-5xl">{title}</h1>
      <p className="mt-3 text-muted">Last updated: {updated}</p>
      <p className="mt-6 text-lg">90 Second Stories is run by {OWNER_NAME}. Write to us at <ContactEmail subject={title} />.</p>
      {children}
    </main>
  );
}

export function Part({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-10 scroll-mt-6 space-y-4 text-lg">
      <h2 className="font-display text-2xl leading-tight md:text-3xl">{title}</h2>
      {children}
    </section>
  );
}
