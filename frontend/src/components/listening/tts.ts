// Pure helpers for browser speech synthesis (no DOM access here, so they are unit-testable).

export type Gender = "male" | "female";

/** Subset of SpeechSynthesisVoice used for selection. */
export interface VoiceLike {
  name: string;
  lang: string;
  voiceURI?: string;
  localService?: boolean;
  default?: boolean;
}

export type SpeakerVoice<V extends VoiceLike = VoiceLike> = { voice: V | null; pitch: number; rate: number };

const FEMALE_HINTS = [
  "female", "woman", "zira", "hazel", "susan", "libby", "sonia", "mia", "maisie", "kate", "serena", "martha", "stephanie",
  "karen", "moira", "tessa", "samantha", "victoria", "fiona", "catherine", "allison", "ava", "joanna", "emma", "amy",
  "olivia", "natasha", "jenny", "aria", "heera", "veena", "clara", "ellie", "bella", "abbi", "hollie", "michelle", "nicky",
];
const MALE_HINTS = [
  "male", "man", "daniel", "george", "ryan", "thomas", "alfie", "arthur", "oliver", "elliot", "ethan", "noah", "guy",
  "alex", "fred", "james", "rishi", "lee", "gordon", "aaron", "david", "mark", "brian", "william", "liam", "jacob",
  "christopher", "eric", "roger", "steffan", "brandon", "andrew", "tom", "reed", "rocko",
];

/** Guesses a voice's gender from its name ("Google UK English Female", "Microsoft Ryan", "Daniel"). */
export function guessGender(name: string): Gender | null {
  const n = name.toLowerCase();
  const words = n.split(/[^a-z]+/).filter(Boolean);
  if (words.includes("female") || words.includes("woman")) return "female";
  if (words.includes("male") || words.includes("man")) return "male";
  if (words.some((w) => FEMALE_HINTS.includes(w))) return "female";
  if (words.some((w) => MALE_HINTS.includes(w))) return "male";
  return null;
}

function langScore(lang: string): number {
  const l = lang.toLowerCase().replace("_", "-");
  if (l === "en-gb") return 0;
  if (l === "en-ie" || l === "en-au" || l === "en-nz") return 1;
  if (l === "en-us") return 2;
  if (l.startsWith("en")) return 3;
  return 9;
}

/** English voices only, British first, then other native varieties, then any English; local voices first within a tier. */
export function rankEnglishVoices<V extends VoiceLike>(voices: readonly V[]): V[] {
  return voices
    .filter((v) => langScore(v.lang) < 9)
    .map((v, i) => ({ v, i }))
    .sort((a, b) => langScore(a.v.lang) - langScore(b.v.lang) || Number(b.v.localService ?? false) - Number(a.v.localService ?? false) || a.i - b.i)
    .map((x) => x.v);
}

/** Best single en-GB voice (for the speaking examiner), optionally of a given gender. */
export function pickVoice<V extends VoiceLike>(voices: readonly V[], gender?: Gender): V | null {
  const ranked = rankEnglishVoices(voices);
  if (!ranked.length) return null;
  if (gender) {
    const best = ranked.find((v) => guessGender(v.name) === gender && langScore(v.lang) === langScore(ranked[0].lang));
    if (best) return best;
  }
  return ranked[0];
}

/**
 * Gives every speaker of a transcript a voice. Prefers voices whose guessed gender matches
 * the hint and avoids reusing a voice while unused English voices remain. Pitch and rate differ
 * per speaker so that two speakers sharing one voice still sound distinct.
 */
export function assignVoices<V extends VoiceLike>(speakers: string[], genders: Record<string, Gender>, voices: readonly V[]): Record<string, SpeakerVoice<V>> {
  const ranked = rankEnglishVoices(voices);
  const used = new Set<V>();
  const out: Record<string, SpeakerVoice<V>> = {};
  const perGender: Record<Gender, number> = { male: 0, female: 0 };
  speakers.forEach((speaker, idx) => {
    const g: Gender = genders[speaker] ?? (idx % 2 === 0 ? "female" : "male");
    const nth = perGender[g]++;
    const voice: V | null =
      ranked.find((v) => !used.has(v) && guessGender(v.name) === g) ??
      ranked.find((v) => !used.has(v) && guessGender(v.name) === null) ??
      ranked.find((v) => guessGender(v.name) === g) ??
      ranked.find((v) => !used.has(v)) ??
      ranked[0] ??
      null;
    if (voice) used.add(voice);
    const matches = voice ? guessGender(voice.name) === g : false;
    // When the voice gender is unknown or wrong, push the pitch further to suggest the intended gender.
    const basePitch = g === "female" ? (matches ? 1.08 : 1.3) : matches ? 0.92 : 0.7;
    const pitch = clamp(basePitch + (nth % 2 === 0 ? 0 : g === "female" ? -0.08 : 0.08) * Math.ceil(nth / 2), 0.5, 1.6);
    const rate = clamp(0.95 + ((idx % 3) - 1) * 0.04, 0.8, 1.1);
    out[speaker] = { voice, pitch: round2(pitch), rate: round2(rate) };
  });
  return out;
}

/** Splits long text into chunks of at most `max` characters at sentence/clause boundaries (Chrome cuts long utterances). */
export function chunkText(text: string, max = 220): string[] {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return [];
  if (t.length <= max) return [t];
  const sentences = t.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [t];
  const chunks: string[] = [];
  let cur = "";
  const push = (s: string) => {
    const v = s.trim();
    if (v) chunks.push(v);
  };
  for (const s of sentences) {
    if ((cur + s).length <= max) {
      cur += s;
      continue;
    }
    push(cur);
    cur = "";
    if (s.length <= max) {
      cur = s;
      continue;
    }
    // A single very long sentence: split at commas, then at spaces.
    let rest = s;
    while (rest.length > max) {
      let cut = rest.lastIndexOf(", ", max);
      if (cut < max / 3) cut = rest.lastIndexOf(" ", max);
      if (cut <= 0) cut = max;
      push(rest.slice(0, cut + 1));
      rest = rest.slice(cut + 1);
    }
    cur = rest;
  }
  push(cur);
  return chunks;
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}
function round2(v: number) {
  return Math.round(v * 100) / 100;
}
