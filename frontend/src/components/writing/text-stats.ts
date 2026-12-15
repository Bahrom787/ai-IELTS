import { countWords } from "@/lib/utils";

/** Paragraphs = blocks separated by line breaks that contain at least one word. */
export function countParagraphs(text: string): number {
  return text.split(/\n+/).filter((p) => countWords(p) > 0).length;
}

export type LengthLevel = "empty" | "short" | "close" | "ok";

/** How the word count relates to the minimum: under 80% short, under 100% close, else ok. */
export function lengthLevel(words: number, minWords: number): LengthLevel {
  if (words === 0) return "empty";
  if (words >= minWords) return "ok";
  return words >= minWords * 0.8 ? "close" : "short";
}

export type Draft = { text: string; savedAt: number };

export const draftKey = (attemptId: string) => `ielts-writing-draft-${attemptId}`;

/** Picks the text to restore: the local draft wins when it differs from the server copy and is not empty. */
export function pickDraft(serverText: string, local: Draft | null): { text: string; restored: boolean } {
  if (local && local.text.trim() && local.text !== serverText) return { text: local.text, restored: true };
  return { text: serverText, restored: false };
}

export function parseDraft(raw: string | null): Draft | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<Draft>;
    return typeof d.text === "string" ? { text: d.text, savedAt: typeof d.savedAt === "number" ? d.savedAt : 0 } : null;
  } catch {
    return null;
  }
}
