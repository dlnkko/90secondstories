import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ADS, findAd } from "@/lib/ads";
import { DataFast } from "../../datafast";
import { Funnel } from "../../funnel";
import { Pixel } from "../../pixel";

// Shown at /?s=<key>, through the rewrite in next.config.ts.
export const dynamicParams = false;
export const metadata: Metadata = { alternates: { canonical: "/" } };

export function generateStaticParams() {
  return Object.keys(ADS).map((key) => ({ key }));
}

export default async function AdPage({ params }: { params: Promise<{ key: string }> }) {
  const ad = findAd((await params).key);
  if (!ad) notFound();
  return (
    <>
      <Funnel key={ad} adKey={ad} />
      <Pixel />
      <DataFast />
    </>
  );
}
