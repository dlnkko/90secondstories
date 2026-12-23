import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { leadCharacters } from "@/lib/pipeline";
import { sharedFilm } from "@/lib/share";

export const runtime = "nodejs";
export const alt = "The characters of this film";
// WhatsApp skips a heavy picture, so this one stays small.
export const size = { width: 800, height: 420 };
export const contentType = "image/png";

// The card for a shared link: the film's title over its own characters.
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const [film, font] = await Promise.all([sharedFilm((await params).slug), readFile(path.join(process.cwd(), "assets/Caprasimo-Regular.ttf"))]);
  const title = film?.project.title || "90 Second Stories";
  const faces = (film ? leadCharacters(film.project) : [])
    .map((character) => [character.portraitPublicPath, character.portraitRemoteUrl].find((url) => /^https:/.test(url || "")))
    .filter((url): url is string => Boolean(url))
    .slice(0, 3);
  const side = faces.length > 2 ? 226 : 246;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#0d3b3e", color: "#ffffff", fontFamily: "Caprasimo", padding: 26 }}>
        {faces.length > 0 && (
          <div style={{ display: "flex", gap: 16 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {faces.map((url) => <img key={url} src={url} alt="" width={side} height={side} style={{ borderRadius: 14, objectFit: "cover" }} />)}
          </div>
        )}
        <div style={{ display: "flex", marginTop: 20, fontSize: title.length > 34 ? 32 : 43, textAlign: "center", lineHeight: 1.1 }}>{title}</div>
        <div style={{ display: "flex", marginTop: 9, fontSize: 19, color: "#ffc233" }}>90 Second Stories</div>
      </div>
    ),
    { ...size, fonts: [{ name: "Caprasimo", data: font, style: "normal", weight: 400 }] },
  );
}
