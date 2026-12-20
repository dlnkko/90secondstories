import { getSecrets } from "./config";
import { looksLikeSpeaker, normalizeVoiceoverCues } from "./script-cues";
import { scriptAsksForCameras } from "./shots";
import { sonnetText } from "./sonnet";

const GEMINI_MODEL = "gemini-3.8-flash";
const CHUNK = 180_000;

const RULES = `You turn a family's true memory into the screenplay of a short animated film. It is a gift, not an ad. There is no product.

The document may be a brief, a shot list, a table, notes, or a script mixed with other material. Read all of it. The film comes only from what the user wrote. Do not invent people, places, events, or words that someone in the story says. Do not drop a spoken line. The only lines you write are the narrator's.

Write a screenplay with this shape:
- First line, always: DURATION: N seconds. N is the exact length. The picture during a spoken line is already inside the time it takes to say that line. Add about a second and a half after each shot for the look or the move that happens once the line is finished. A shot with no spoken line is about 3 seconds. When the request names a FILM LENGTH, N is that length.
- ASPECT: 9:16 or 16:9 or 1:1, only when the source states it.
- CAST: each person once, with the look and role the source gives. One person per line.
- PLACES: each place once.
- LOOK: wardrobe, product, and recurring objects once.
- Then the scenes, in order. Each scene heading is a line like INT. KITCHEN - DAY or EXT. STREET - NIGHT. Use the place the source names. If the source never says inside or outside, still start the heading with INT. and that place name.
- Each numbered row, timed shot, or separate picture the user wrote is its own scene, in that order. Do not merge rows. Do not split one row into extra scenes. Do not invent a scene the source does not have.
- A picture with no spoken line is still a scene.
- Action is normal sentences: who is there, what they do, and the visual facts that belong to that moment. Put a repeated character or place description in CAST, PLACES, or LOOK, not in every scene.
- A spoken line is the character name alone in capitals, then the exact line on the next line inside quotation marks. Keep every spoken word in order. Do not shorten a line, do not paraphrase it, and do not drop it.
TYLER
"Leave some for me."
- VO, V.O., V.O, V/O, and Voiceover mean voice-over. Write that cue as (V.O.) on the speaker's name line. Keep the speaker the source names. Do not drop (V.O.) and do not give that line to someone else. A (V.O.) line is heard, and that person's mouth stays closed. (O.S.) stays on the name when the source says that person is off screen.
- Alternate versions and unused hooks go under a final heading UNUSED and are not extra scenes.
- Captions that repeat a spoken line are not a second line.
- Details that are not scenes still count. Use the looks, the product, the brand, the relationships, the tone, what must be shown, and what must stay out when you write the scenes.
- Write each of those facts once: a person in CAST, a place in PLACES, a product, a wardrobe, or a rule in LOOK. The action of each scene follows those facts.
- A note that changes no picture and no spoken line stays out of the screenplay.

THE NARRATOR
- One narrator tells the story from beginning to end, as the person who wrote it would tell it to the family. If they wrote "my grandfather", the narrator says "my grandfather". Put the narrator in CAST as: NARRATOR, heard only, never seen.
- Write each narrator line as NARRATOR (V.O.) on its own line, then the sentence in quotation marks on the next line.
NARRATOR (V.O.)
"That winter, my grandfather got on the wrong bus."
- Use only facts from the source, and keep the writer's own phrases whenever they work out loud. Do not add a feeling, a detail, or a moral the source does not give.
- One or two short sentences per line, 5 to 20 words. Plain spoken words. Say what the picture cannot show: the year, the reason, what was at stake, what it led to. Do not describe what we are already watching.
- For a 90 second film, the narrator and the characters together speak 130 to 165 words. A source with few facts gets fewer words, never invented ones.
- The first line lands in the first scene and makes us want the next one.
- The narrator is silent in a scene where a character speaks. Leave three or four scenes with no voice at all, where the picture is funnier or stronger alone.
- A line the source gives to a person is spoken by that person, on screen, in those exact words. The narrator does not repeat it.

THE SHAPE
- 14 to 18 scenes for 90 seconds. Vary them: quick ones for action and comedy, longer ones for a look or a feeling.
- Keep the order of the source. Start with the person already in the middle of something, in the first place the source names. Do not open on a second person before the story reaches them.
- The moment that changed everything gets the most room.
- What the source says happened afterward, the years, the marriage, what was kept or never finished, belongs to the narrator in the last two or three scenes. Never leave it only in the action text, because nobody reads that. The source's strongest closing fact is the last line heard, over one held picture of the people or the object it is about.

Never do these:
- Do not number scenes or shots.
- Do not write timestamps or clock ranges.
- Do not write camera sizes, close-ups, wide shots, medium shots, full shots, tracking shots, dollies, low angles, high angles, or over-the-shoulder.
- Do not write a shot list.
- Do not summarize the dialogue. Copy it.
- Output the screenplay only.`;

type GeminiJson = {
  error?: { message?: string };
  candidates?: Array<{
    finishReason?: string;
    content?: { parts?: Array<{ text?: string }> };
  }>;
};

function speakerCue(line: string) {
  const name = line.trim().replace(/\([^)]*\)/g, " ").replace(/:$/, "").replace(/\s+/g, " ").trim();
  if (!name || name !== name.toUpperCase()) return false;
  if (/^(?:CAST|PLACES|LOOK|UNUSED|DURATION|ASPECT|SCENE|ESCENA|ACT|ACTO)$/i.test(name)) return false;
  return looksLikeSpeaker(name);
}

function wrapQuotes(line: string) {
  const trimmed = line.trim();
  if (!trimmed || /^[“"][^”"]+[”"]$/.test(trimmed)) return line;
  const indent = line.match(/^\s*/)?.[0] || "";
  return `${indent}"${trimmed}"`;
}

export function quoteSpokenLines(screenplay: string) {
  const rows = normalizeVoiceoverCues(screenplay).split("\n");
  const out: string[] = [];
  let inScenes = false;
  let index = 0;
  while (index < rows.length) {
    const row = rows[index];
    if (/^(?:INT\.?|EXT\.?|INT\/EXT\.?|I\/E\.)\b/i.test(row.trim())) inScenes = true;
    out.push(row);
    index += 1;
    if (!inScenes || !speakerCue(row)) continue;
    while (index < rows.length && /^\([^)]*\)$/.test(rows[index].trim())) {
      out.push(rows[index]);
      index += 1;
    }
    while (
      index < rows.length &&
      rows[index].trim() &&
      !speakerCue(rows[index]) &&
      !/^(?:INT\.?|EXT\.?|INT\/EXT\.?|I\/E\.)\b/i.test(rows[index].trim())
    ) {
      out.push(wrapQuotes(rows[index]));
      index += 1;
    }
  }
  return out.join("\n");
}

function cleanScreenplay(text: string) {
  let value = text.replace(/\r/g, "").trim();
  value = value.replace(/^```[a-z]*\n?/i, "").replace(/\n```$/i, "").trim();
  const start = value.search(/(?:^|\n)\s*(?:DURATION|ASPECT|CAST|PLACES|LOOK|INT\.|EXT\.|INT\/EXT|I\/E\.)\b/i);
  if (start > 0 && start < 500) value = value.slice(start).trim();
  return value;
}

function shotListWeight(text: string) {
  const numbered = (text.match(/^\s*\d+\s*[.)]\s+\S/gm) || []).length;
  const clocks = (text.match(/\d{1,2}:\d{2}\s*(?:to|–|—|-)\s*\d{1,2}:\d{2}/g) || []).length;
  return numbered + clocks;
}

function needsRewrite(text: string) {
  return shotListWeight(text) >= 20 || scriptAsksForCameras(text);
}

async function geminiWrite(prompt: string) {
  const key = getSecrets().geminiApiKey;
  if (!key) throw new Error("GEMINI_API_KEY is missing.");
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(90_000),
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: `${RULES}\n\n${prompt}` }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 32768 },
      }),
    },
  );
  const json = (await response.json().catch(() => ({}))) as GeminiJson;
  if (!response.ok) throw new Error(json.error?.message?.slice(0, 180) || "Couldn't read that document.");
  const text = (json.candidates || [])
    .flatMap((candidate) => candidate.content?.parts || [])
    .map((part) => part.text || "")
    .join("\n")
    .trim();
  if (!text) throw new Error("Couldn't read that document.");
  return { text, truncated: json.candidates?.[0]?.finishReason === "MAX_TOKENS" };
}

async function geminiPass(prompt: string) {
  let { text, truncated } = await geminiWrite(prompt);
  if (!truncated) return text;
  const more = await geminiWrite(
    `${prompt}\n\nSCREENPLAY SO FAR:\n${text}\n\nContinue from the next line. Do not repeat lines already written.`,
  );
  return `${text}\n${more.text}`.trim();
}

function chunkPrompt(source: string, part: number, parts: number, soFar: string) {
  const place =
    parts > 1
      ? `This is part ${part} of ${parts} of one document. Read this part together with the screenplay so far.\n\n`
      : "";
  const prior = soFar ? `SCREENPLAY SO FAR:\n${soFar}\n\nExtend it with this part. Do not repeat scenes already written.\n\n` : "";
  return `${place}${prior}SOURCE:\n${source}`;
}

async function geminiScreenplay(source: string) {
  const parts = Math.max(1, Math.ceil(source.length / CHUNK));
  let screenplay = "";
  for (let index = 0; index < parts; index += 1) {
    const slice = source.slice(index * CHUNK, (index + 1) * CHUNK);
    const next = await geminiPass(chunkPrompt(slice, index + 1, parts, screenplay));
    screenplay = parts === 1 ? next : cleanScreenplay(`${screenplay}\n${next}`);
  }
  screenplay = cleanScreenplay(screenplay);
  if (!needsRewrite(screenplay)) return screenplay;
  const rewritten = await geminiPass(
    `The draft below is still a shot list or it still names cameras. Rewrite it as the screenplay. Keep every spoken line, every event, and the DURATION line. Do not add clock times or camera sizes.\n\nSOURCE:\n${source.slice(0, CHUNK)}\n\nDRAFT:\n${screenplay}`,
  );
  return cleanScreenplay(rewritten);
}

async function claudeScreenplay(source: string) {
  const clipped = source.length > 180_000 ? source.slice(0, 180_000) : source;
  const text = await sonnetText(RULES, `SOURCE:\n${clipped}`, { maxTokens: 32000, effort: true });
  const screenplay = cleanScreenplay(text);
  if (!screenplay) throw new Error("Couldn't read that document.");
  return screenplay;
}

export async function structureScript(source: string, seconds: number) {
  const story = normalizeVoiceoverCues(source).trim();
  if (!story) throw new Error("Missing script.");
  const text = `FILM LENGTH: ${seconds} seconds\n\n${story}`;
  if (text.length > 900_000) throw new Error("That document is too long to read in one pass.");
  try {
    const screenplay = quoteSpokenLines(await geminiScreenplay(text));
    if (screenplay.trim().length >= 40) return screenplay.trim();
  } catch {
    // Gemini could not read this document. Claude is the fallback.
  }
  return quoteSpokenLines(await claudeScreenplay(text)).trim();
}
