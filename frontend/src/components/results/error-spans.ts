// Locates AI-reported errors (by their `original` text) inside an essay so they can be underlined.

export type Span = { start: number; end: number; index: number };
export type Segment = { text: string; start: number; end: number; index: number | null };

function findFree(text: string, needle: string, taken: Span[], caseInsensitive: boolean): number {
  const hay = caseInsensitive ? text.toLowerCase() : text;
  const n = caseInsensitive ? needle.toLowerCase() : needle;
  let from = 0;
  for (;;) {
    const at = hay.indexOf(n, from);
    if (at < 0) return -1;
    const end = at + n.length;
    if (!taken.some((s) => at < s.end && end > s.start)) return at;
    from = at + 1;
  }
}

/**
 * Finds a non-overlapping span for each error's original text (exact match first, then case-insensitive).
 * Errors that cannot be found or would overlap an earlier one are skipped. Result is sorted by start.
 */
export function locateErrors(text: string, originals: string[]): Span[] {
  const spans: Span[] = [];
  originals.forEach((raw, index) => {
    const needle = raw.trim();
    if (needle.length < 1) return;
    let at = findFree(text, needle, spans, false);
    if (at < 0) at = findFree(text, needle, spans, true);
    if (at < 0) return;
    spans.push({ start: at, end: at + needle.length, index });
  });
  return spans.sort((a, b) => a.start - b.start);
}

/** Cuts text into plain and error segments following sorted non-overlapping spans. */
export function splitBySpans(text: string, spans: Span[]): Segment[] {
  const out: Segment[] = [];
  let pos = 0;
  for (const s of spans) {
    if (s.start > pos) out.push({ text: text.slice(pos, s.start), start: pos, end: s.start, index: null });
    out.push({ text: text.slice(s.start, s.end), start: s.start, end: s.end, index: s.index });
    pos = s.end;
  }
  if (pos < text.length) out.push({ text: text.slice(pos), start: pos, end: text.length, index: null });
  return out;
}
