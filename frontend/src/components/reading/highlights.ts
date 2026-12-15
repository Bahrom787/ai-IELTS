// Character-range highlights inside one paragraph. Ranges are half-open [start, end).

export type HRange = { start: number; end: number };
export type HSegment = { text: string; start: number; end: number; marked: boolean };

/** Adds a range, merging it with overlapping or touching ranges. Result is sorted and disjoint. */
export function addRange(ranges: HRange[], r: HRange): HRange[] {
  const start = Math.min(r.start, r.end);
  const end = Math.max(r.start, r.end);
  if (end <= start) return normalize(ranges);
  return normalize([...ranges, { start, end }]);
}

/** Removes the range that contains character position `pos` (start <= pos < end). */
export function removeRangeAt(ranges: HRange[], pos: number): HRange[] {
  return ranges.filter((x) => !(pos >= x.start && pos < x.end));
}

/** Removes a span from all ranges, splitting ranges that contain it. */
export function subtractRange(ranges: HRange[], r: HRange): HRange[] {
  const out: HRange[] = [];
  for (const x of ranges) {
    if (r.end <= x.start || r.start >= x.end) {
      out.push(x);
      continue;
    }
    if (x.start < r.start) out.push({ start: x.start, end: r.start });
    if (r.end < x.end) out.push({ start: r.end, end: x.end });
  }
  return out;
}

export function normalize(ranges: HRange[]): HRange[] {
  const sorted = ranges.filter((r) => r.end > r.start).sort((a, b) => a.start - b.start || a.end - b.end);
  const out: HRange[] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else out.push({ ...r });
  }
  return out;
}

/** Splits text into plain and highlighted segments (ranges are clamped to the text). */
export function segmentText(text: string, ranges: HRange[]): HSegment[] {
  const out: HSegment[] = [];
  let pos = 0;
  for (const r of normalize(ranges.map((x) => ({ start: Math.max(0, x.start), end: Math.min(text.length, x.end) })))) {
    if (r.start > pos) out.push({ text: text.slice(pos, r.start), start: pos, end: r.start, marked: false });
    out.push({ text: text.slice(r.start, r.end), start: r.start, end: r.end, marked: true });
    pos = r.end;
  }
  if (pos < text.length || out.length === 0) out.push({ text: text.slice(pos), start: pos, end: text.length, marked: false });
  return out;
}

/** Shrinks [start, end) so it does not begin or end with whitespace. */
export function trimRange(text: string, start: number, end: number): HRange {
  let s = Math.max(0, Math.min(start, end));
  let e = Math.min(text.length, Math.max(start, end));
  while (s < e && /\s/.test(text[s])) s++;
  while (e > s && /\s/.test(text[e - 1])) e--;
  return { start: s, end: e };
}

/** The sentence(s) of `text` that contain [start, end). */
export function sentenceAround(text: string, start: number, end: number): string {
  let s = start;
  while (s > 0 && !/[.!?]/.test(text[s - 1])) s--;
  let e = end;
  while (e < text.length && !/[.!?]/.test(text[e])) e++;
  if (e < text.length) e++;
  return text.slice(s, e).trim();
}

export function wordCount(s: string): number {
  const t = s.trim();
  return t ? t.split(/\s+/).length : 0;
}
