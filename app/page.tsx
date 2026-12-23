import { findAd } from "@/lib/ads";
import { Funnel } from "./funnel";
import { Pixel } from "./pixel";

export default async function Home({ searchParams }: { searchParams: Promise<{ s?: string | string[] }> }) {
  const ad = findAd((await searchParams).s);
  return (
    <>
      <Funnel key={ad} adKey={ad} />
      <Pixel />
    </>
  );
}
