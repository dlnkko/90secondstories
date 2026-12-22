import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import ffmpegPath from "ffmpeg-static";
import { getSecrets } from "./config";
import { sonnetText } from "./sonnet";

// Frames of a finished part that show the next part its places, its people and where they stand.
// Reference pictures add nothing to the price of a HappyWan video.
const GEMINI_MODEL = "gemini-3.8-flash";
export const MAX_STILLS = 12;
// One frame every 0.75 seconds: 60 pictures of a 45 second part.
export const STILL_STEP = 0.75;

export type StillKind = "place" | "person" | "together" | "ending";

export type StillPick = {
  // Which frame of the part, counted from 1.
  frame: number;
  kind: StillKind;
  name: string;
  shows: string;
  // Film scene numbers of the next part that this frame helps.
  scenes: number[];
  // Of those scenes, the ones where the person wears these clothes, or the place has this light.
  same: number[];
};

export type StillRef = StillPick & { publicPath: string };

export type NextScene = { index: number; place: string; people: string[]; action: string };

function ffmpeg(args: string[]) {
  return new Promise<void>((resolve, reject) => {
    if (!ffmpegPath) return reject(new Error("ffmpeg is not available."));
    execFile(ffmpegPath, args, { timeout: 60_000, maxBuffer: 4 * 1024 * 1024 }, (error, _stdout, stderr) => {
      if (error) reject(new Error((stderr || error.message).trim().slice(0, 300)));
      else resolve();
    });
  });
}

type Picture = { label: string; image: Buffer };

function readJson(text: string) {
  return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as Record<string, unknown>;
}

async function askGemini(rules: string, pictures: Picture[]) {
  const key = getSecrets().geminiApiKey;
  if (!key) throw new Error("GEMINI_API_KEY is missing.");
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(75_000),
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { text: rules },
              ...pictures.flatMap((item) => [{ text: item.label }, { inlineData: { mimeType: "image/jpeg", data: item.image.toString("base64") } }]),
            ],
          },
        ],
        generationConfig: { temperature: 0.1, maxOutputTokens: 8192, responseMimeType: "application/json" },
      }),
    },
  );
  const json = (await response.json().catch(() => ({}))) as {
    error?: { message?: string };
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  if (!response.ok) throw new Error(json.error?.message?.slice(0, 180) || "Couldn't look for frames.");
  return readJson((json.candidates?.[0]?.content?.parts || []).map((part) => part.text || "").join(""));
}

async function askClaude(rules: string, pictures: Picture[]) {
  const text = await sonnetText(
    rules,
    [
      ...pictures.flatMap((item) => [
        { type: "text", text: item.label },
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: item.image.toString("base64") } },
      ]),
      { type: "text", text: "Return the JSON only." },
    ],
    { maxTokens: 6000, effort: false, signal: AbortSignal.timeout(75_000) },
  );
  return readJson(text);
}

const PICK_RULES = `You choose reference frames from a finished part of an animated film. You see the whole part as numbered frames, ${STILL_STEP} seconds apart. The next part is made from them, so its places, people, clothes and positions match.

Return JSON: {"startsRightAfter":false,"frames":[{"frame":17,"kind":"place","name":"","shows":"","scenes":[9,12],"same":[9]}]}

- "frame" is the number of the picture. Choose only sharp ones: no motion blur, and no two shots mixed in a cut or a fade. When several frames of a shot serve, take the sharpest one. A bad frame does harm, so leave a place or a person out when no frame of them is good.
- "scenes" lists the numbers of the NEXT PART scenes this frame helps, copied from the list below. A frame that helps no scene of the next part stays out. A place or a person that does not come back stays out.
- First settle the time of day and the clothes of each scene of the next part. Both stay as they were until a scene says otherwise: a first scene that says nothing about time continues the last seconds of this part, with the same light and clothes, and every scene continues the one before it.
- Every place that comes back gets at least one frame in each light it comes back in, when this part shows it.
- kind "place": a place that comes back in the next part. "name" is the place as the next part writes it. Choose the widest frame, where the walls, windows and furniture can be seen, never only a wall, an object or a face. Up to two frames of a place, from different angles. A different room of the same building is not the same place. "same" lists only the scenes at the same time of day as this frame: a daylight frame is not the same as a night scene.
- kind "person": a person who comes back. "scenes" lists every scene of the next part they are in, also when their clothes change. "name" is their name exactly as listed. One frame with the most of their body and outfit in view, and one where their face is clear, not covered, eyes open, turned to the camera. Make sure it is really that person. "same" lists only the scenes where they wear exactly the clothes of this frame. A scene on another day, weeks or months later, or that names other clothes, is not in "same". When they change clothes inside this video, a scene continues with the last clothes, so choose the frames from there.
- kind "together": the people in one place, with where each one sits or stands. Required whenever two or more people come back to a place where this part shows them together: seats, rows and sides must not change. Choose the frame where all of them and the distance between them can be seen, and say in "shows" the exact spot of each one, such as "Ana sits in the first row by the window, Luis in the third row behind her". Choose these frames before the others. "name" is the place, and "same" works as for a place.
- "same" is [] when no scene qualifies.
- "shows" is one plain sentence of what the frame shows: who is where, and the main furniture or clothes with their colors. Only what you see.
- "startsRightAfter" is true only when the first scene of the next part happens in the same place as the end of this video, minutes later at most.
- At most ${MAX_STILLS - 1} frames.`;

export function readPicks(raw: Record<string, unknown>, next: NextScene[], people: string[], frameCount: number): StillPick[] {
  const picks: StillPick[] = [];
  for (const item of Array.isArray(raw.frames) ? (raw.frames as Array<Record<string, unknown>>) : []) {
    const kind = item.kind as StillKind;
    const frame = Number(item.frame);
    if (!["place", "person", "together"].includes(kind) || !Number.isInteger(frame) || frame < 1 || frame > frameCount) continue;
    const known = people.find((name) => name.toLowerCase() === String(item.name || "").trim().toLowerCase());
    if (kind === "person" && !known) continue;
    // Only scenes of the next part, and for a person only the scenes they are in.
    const scenes = next
      .filter((scene) => (Array.isArray(item.scenes) ? item.scenes : []).map(Number).includes(scene.index))
      .filter((scene) => kind !== "person" || scene.people.some((name) => name.toLowerCase() === known!.toLowerCase()))
      .map((scene) => scene.index);
    if (!scenes.length) continue;
    const name = (known && kind === "person" ? known : String(item.name || "")).replace(/\s+/g, " ").trim().slice(0, 80);
    if (!name || picks.some((pick) => pick.kind === kind && Math.abs(pick.frame - frame) < 2)) continue;
    if (picks.filter((pick) => pick.kind === kind && pick.name.toLowerCase() === name.toLowerCase()).length >= 2) continue;
    picks.push({
      frame,
      kind,
      name,
      shows: String(item.shows || "").replace(/@\w+/g, "").replace(/\s+/g, " ").trim().slice(0, 360),
      scenes,
      same: scenes.filter((index) => (Array.isArray(item.same) ? item.same : []).map(Number).includes(index)),
    });
  }
  const kept = picks.slice(0, MAX_STILLS - 1);
  if (raw.startsRightAfter === true && next[0]) {
    kept.push({ frame: frameCount, kind: "ending", name: next[0].place, shows: "", scenes: [next[0].index], same: [next[0].index] });
  }
  return kept;
}

// Looks at the real frames of the finished part and chooses the ones the next part needs.
export async function chooseStills(video: Buffer, input: { people: string[]; seen: string; next: NextScene[] }) {
  const frames = await grabFrames(video);
  const rules = [
    PICK_RULES,
    `PEOPLE: ${input.people.join(", ") || "none"}`,
    `THIS PART, as written:\n${input.seen}`,
    `NEXT PART:\n${input.next.map((scene) => `Scene ${scene.index} | place: ${scene.place || "not said"} | people: ${scene.people.join(", ") || "none"} | ${scene.action}`).join("\n")}`,
  ].join("\n\n");
  const pictures = frames.map((frame, index) => ({ label: `Frame ${index + 1} (${(index * STILL_STEP).toFixed(1)}s)`, image: frame.small }));
  const raw = await askGemini(rules, pictures).catch((error) => {
    console.warn("stills on Claude", error instanceof Error ? error.message : error);
    return askClaude(rules, pictures);
  });
  return readPicks(raw, input.next, input.people, frames.length).map((pick) => ({ pick, image: frames[pick.frame - 1].full }));
}

async function grabFrames(video: Buffer) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "stills-"));
  try {
    const input = path.join(dir, "in.mp4");
    await writeFile(input, video);
    const rate = `fps=${1 / STILL_STEP}`;
    await ffmpeg([
      "-y", "-i", input,
      "-map", "0:v:0", "-vf", rate, "-q:v", "2", path.join(dir, "full-%03d.jpg"),
      "-map", "0:v:0", "-vf", `${rate},scale=360:-2`, "-q:v", "4", path.join(dir, "small-%03d.jpg"),
    ]);
    const names = (await readdir(dir)).filter((name) => name.startsWith("full-")).sort();
    if (!names.length) throw new Error("That part has no frames.");
    return await Promise.all(
      names.map(async (name) => ({
        full: await readFile(path.join(dir, name)),
        small: await readFile(path.join(dir, name.replace("full-", "small-"))),
      })),
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const HEADING = "[FRAMES FROM THE PREVIOUS PART]";

function sentence(text: string) {
  return text && !/[.!?]$/.test(text) ? `${text}.` : text;
}

function sceneWords(numbers: number[]) {
  const list = [...new Set(numbers)].sort((left, right) => left - right);
  if (list.length === 1) return { title: `SCENE ${list[0]}`, verb: "happens" };
  return { title: `SCENES ${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`, verb: "happen" };
}

function stillLine(still: StillPick, tag: string, sceneNumbers: Map<number, number[]>) {
  const numbersOf = (scenes: number[]) => scenes.flatMap((scene) => sceneNumbers.get(scene) || []);
  const all = numbersOf(still.scenes);
  if (!all.length) return "";
  const { title, verb } = sceneWords(all);
  const same = numbersOf(still.same);
  const other = numbersOf(still.scenes.filter((scene) => !still.same.includes(scene)));
  const shows = sentence(still.shows);
  if (still.kind === "place") {
    const light = other.length ? ` ${sceneWords(other).title}: another time of day, so only the light changes.` : "";
    return `- ${tag} is ${still.name}. ${shows} ${title} ${verb} in this exact place: the same walls, windows, furniture and colors.${light}`;
  }
  if (still.kind === "person") {
    const kept = same.length ? ` ${sceneWords(same).title}: these same clothes.` : "";
    const changed = other.length ? ` ${sceneWords(other).title}: not these clothes, the scene says what they wear.` : "";
    return `- ${tag} is ${still.name}. ${shows} In ${title}, keep this face, hair and body.${kept}${changed}`;
  }
  if (still.kind === "together") {
    return `- ${tag} shows where people are in ${still.name}. ${shows} ${title} ${verb} in this layout. Each person keeps their side until the action moves them. Clothes follow the scene.`;
  }
  return `- ${tag} is the last frame of the previous part. ${title} starts right after it, with the same positions, clothes and light.`;
}

/** Adds one labeled line per frame to a finished prompt. sceneNumbers turns a film scene into the SCENE numbers of this prompt. */
export function withStillFrames(prompt: string, stills: StillPick[], imagesBefore: number, sceneNumbers: Map<number, number[]>) {
  const start = prompt.indexOf(HEADING);
  const breakdown = prompt.indexOf("[SCENE BREAKDOWN]");
  const clean = start >= 0 && breakdown > start ? prompt.slice(0, start) + prompt.slice(breakdown) : prompt;
  const lines = stills.map((still, index) =>
    stillLine(still, `@Image${imagesBefore + index + 1}`, sceneNumbers).replace(/\s{2,}/g, " "),
  ).filter(Boolean);
  if (!lines.length) return clean;
  const block = [
    HEADING,
    "These pictures are frames of the finished previous part. Use each one only in the scenes it names. They fix the place, the look and the positions. Do not replay them as shots.",
    ...lines,
  ].join("\n");
  return clean.includes("[SCENE BREAKDOWN]") ? clean.replace("[SCENE BREAKDOWN]", () => `${block}\n[SCENE BREAKDOWN]`) : `${clean}\n${block}`;
}
