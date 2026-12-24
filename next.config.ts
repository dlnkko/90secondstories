import type { NextConfig } from "next";
import { ADS } from "./lib/ads";

const nextConfig: NextConfig = {
  serverExternalPackages: ["unpdf", "mammoth", "ffmpeg-static"],
  experimental: {
    turbopackFileSystemCacheForDev: false,
    // The styles travel inside the page, so the browser draws it without waiting for a second file.
    inlineCss: true,
  },
  // An ad's link, /?s=<key>, gets its own ready-made page. Reading ?s= in the page itself would build it again on every visit.
  async rewrites() {
    return {
      // One rule per ad: Vercel ignores capitals when it compares, so ?s=Grandad must lead to the exact name too.
      beforeFiles: Object.keys(ADS).map((ad) => ({ source: "/", has: [{ type: "query" as const, key: "s", value: ad }], destination: `/ad/${ad}` })),
      afterFiles: [],
      fallback: [],
    };
  },
  // A changed sample picture needs a new file name, or returning visitors keep the old one for a month.
  async headers() {
    return [
      { source: "/samples/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000" }] },
      // The next page, and the analytics on it, only learn that the visitor came from this site, not from which story.
      ...["/story/:path*", "/watch/:path*"].map((source) => ({ source, headers: [{ key: "Referrer-Policy", value: "origin" }] })),
    ];
  },
};

export default nextConfig;
