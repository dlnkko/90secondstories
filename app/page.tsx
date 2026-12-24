import { DataFast } from "./datafast";
import { Funnel } from "./funnel";
import { Pixel } from "./pixel";

// Someone who comes from an ad gets app/ad/[key] instead. See next.config.ts.
export default function Home() {
  return (
    <>
      <Funnel key="home" />
      <Pixel />
      <DataFast />
    </>
  );
}
