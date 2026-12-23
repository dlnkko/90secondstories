import type { Project, Scene } from "./types";

// One person who is young in part of the film and older in the rest is two characters with the same face,
// "Young Gaby" and "Older Gaby", so each scene gets the picture of its own age.
export type TwoAges = { person: string; then: string; now: string };

const AGE_WORD = /^(?:young|older)\s+/i;
const TITLE =
  /^(?:mama|mamá|papa|papá|mom|mommy|mum|dad|daddy|grandma|grandpa|granny|grandmother|grandfather|nana|nona|abuela|abuelo|abuelita|abuelito|t[ií]a|t[ií]o|aunt|auntie|uncle|cousin|mother|father|sister|brother|mr\.?|mrs\.?|ms\.?|miss|dr\.?|don|doña|señora?|sir|little|big|baby|the)$/i;

export function twoAgeNames(person: string): TwoAges {
  // A cue longer than three words stops reading as a name.
  const words = person.split(/\s+/);
  const base = words.length > 2 ? shortName(person) : person;
  return { person, then: `Young ${base}`, now: `Older ${base}` };
}

export function withoutAge(name: string) {
  return name.trim().replace(AGE_WORD, "");
}

// The one word people use for someone: "Frederick" for Frederick Patrick, "Gaby" for Mama Gaby. The two ages are never shortened.
export function shortName(name: string) {
  const full = name.trim();
  const words = full.split(/\s+/);
  if (words.length < 2 || AGE_WORD.test(full)) return full;
  return TITLE.test(words[0]) ? words[words.length - 1] : words[0];
}

const same = (left: string, right: string) => left.trim().toLowerCase() === right.trim().toLowerCase();

export function castNames(project: Project) {
  return project.castNames?.length ? project.castNames : project.mainPeople || [];
}

// The customer's own spelling of a name the script or the storyboard shortened. Empty when it is nobody they named.
export function castName(project: Project, raw: string) {
  const names = castNames(project);
  const exact = names.find((name) => same(name, raw));
  if (exact) return exact;
  const close = names.filter((name) => same(shortName(name), shortName(raw)));
  return close.length === 1 ? close[0] : "";
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// A pattern for the whole name. "\\b" does not see the end of "José".
export function wholeName(name: string) {
  return `(?<![\\wÀ-ɏ])${escapeRegExp(name)}(?![\\wÀ-ɏ])`;
}

const says = (text: string, name: string) => new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(name)}(?![\\p{L}\\p{N}])`, "iu").test(text);

function sceneWords(scene: Scene) {
  return [scene.summary, ...(scene.shots || []).map((shot) => shot.action)].join(" ");
}

// Each scene ends up with one age of the person, also when the storyboard wrote the plain name.
export function settleTwoAges(project: Project) {
  for (const pair of project.twoAges || []) {
    let current = pair.then;
    const mine = (name: string) => [pair.then, pair.now, pair.person, shortName(pair.person)].some((item) => same(item, name));
    for (const scene of [...project.scenes].sort((left, right) => left.index - right.index)) {
      const words = sceneWords(scene);
      const names = [...scene.dialogue.filter((line) => !line.voiceover).map((line) => line.speaker), ...scene.characterNames, ...scene.extraNames];
      if (!names.some(mine) && !scene.dialogue.some((line) => mine(line.speaker)) && !says(words, shortName(pair.person))) continue;
      const age = [pair.then, pair.now].find((item) => names.some((name) => same(name, item)) && !(says(words, item === pair.then ? pair.now : pair.then) && !says(words, item)));
      current = age || [pair.then, pair.now].find((item) => says(words, item)) || current;
      const settle = (list: string[]) => [...new Set(list.map((name) => (mine(name) ? current : name)))];
      scene.characterNames = settle(scene.characterNames);
      scene.extraNames = settle(scene.extraNames).filter((name) => !scene.characterNames.includes(name));
      for (const line of scene.dialogue) if (mine(line.speaker)) line.speaker = current;
      const bare = new RegExp(`(?<!(?:Young|Older)\\s)(?<![\\p{L}\\p{N}])(?:${escapeRegExp(pair.person)}|${escapeRegExp(shortName(pair.person))})(?![\\p{L}\\p{N}])`, "gu");
      const spell = (text: string) => text.replace(bare, (match, at: number, all: string) => (/(?:Young|Older)\s+(?:\p{L}+\s+)?$/u.test(all.slice(0, at)) ? match : current));
      scene.summary = spell(scene.summary);
      for (const shot of scene.shots || []) shot.action = spell(shot.action);
    }
  }
}

// What the script writer is told.
export function twoAgesNotes(pairs: TwoAges[] = []) {
  if (!pairs.length) return "";
  const lines = pairs.map(
    ({ person, then, now }) =>
      `- ${person} is seen at two ages. ${then} and ${now} are the same person. CAST has both, with these exact names, and never plain ${person}. The scenes of the past use ${then}, the later scenes use ${now}, and the film shows both. They are never in the same scene: the age changes with a cut to a new scene in a later time. In the action and on the name line of a spoken line write ${then} or ${now}, always the full name. When people speak, they just say ${person}.`,
  );
  return `\n\nPEOPLE AT TWO AGES:\n${lines.join("\n")}`;
}

export function twoAgesProblem(screenplay: string, pairs: TwoAges[] = []) {
  const scenes = screenplay.split(/^(?=(?:INT|EXT|I\/E)\b)/im).filter((scene) => /^(?:INT|EXT|I\/E)\b/i.test(scene));
  for (const { person, then, now } of pairs) {
    for (const scene of scenes) {
      const rows = scene.split("\n").map((row) => row.trim());
      const action = rows.filter((row) => !/^[“"]/.test(row)).join("\n");
      if (says(action, then) && says(action, now)) return `${then} and ${now} are in the same scene. They are one person at two ages, so give each age its own scene.`;
      if (rows.some((row) => same(row.replace(/\([^)]*\)/g, ""), person))) return `A spoken line belongs to ${person}. Its name line must be ${then.toUpperCase()} or ${now.toUpperCase()}.`;
    }
  }
  return "";
}

// A part of the video only gets the picture of the age it shows, so the other age cannot slip in.
export function withoutUnseenAges<T extends { kind: string; name: string }>(project: Project, sceneIndexes: number[], images: T[]) {
  const ages = (project.twoAges || []).flatMap((pair) => [pair.then, pair.now]);
  const scenes = project.scenes.filter((scene) => sceneIndexes.includes(scene.index));
  const seen = (name: string) => scenes.some((scene) => scene.characterNames.some((item) => same(item, name)) || scene.dialogue.some((line) => same(line.speaker, name)));
  return images.filter((image) => image.kind !== "character" || !ages.some((age) => same(age, image.name)) || seen(image.name));
}
