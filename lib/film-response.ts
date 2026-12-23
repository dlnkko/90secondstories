import { slugify } from "./ids";

// Plays the film in the browser, or saves it with ?save=1. The storage link itself is never shown.
export async function filmResponse(request: Request, title: string, src: string) {
  const range = request.headers.get("range");
  const file = await fetch(new URL(src, request.url), { headers: range ? { Range: range } : {} });
  if (!file.ok || !file.body) return Response.json({ error: "The film isn't available right now." }, { status: 502 });
  const headers = new Headers({ "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600" });
  for (const name of ["content-length", "content-range"]) {
    const value = file.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (new URL(request.url).searchParams.has("save")) {
    headers.set("Content-Disposition", `attachment; filename="${title.trim() ? slugify(title) : "my-film"}.mp4"`);
  }
  return new Response(file.body, { status: file.status, headers });
}
