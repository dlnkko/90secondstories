import { NextResponse } from "next/server";
import { filmResponse } from "@/lib/film-response";
import { sharedFilm } from "@/lib/share";

export const runtime = "nodejs";
export const maxDuration = 300;

// The film for anyone with the shared link.
export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const film = await sharedFilm((await context.params).slug);
  if (!film) return NextResponse.json({ error: "Film not found." }, { status: 404 });
  return filmResponse(request, film.project.title, film.src);
}
