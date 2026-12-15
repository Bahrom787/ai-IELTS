// Locates a JSON.parse error inside the editor text (browsers report it in different formats).

export type JsonErrorPosition = { line: number; column: number; offset: number };

/** Offset of the start of a 1-based line/column. */
function offsetOf(text: string, line: number, column: number): number {
  let offset = 0;
  for (let l = 1; l < line; l++) {
    const nl = text.indexOf("\n", offset);
    if (nl === -1) return text.length;
    offset = nl + 1;
  }
  return Math.min(text.length, offset + Math.max(0, column - 1));
}

/** 1-based line/column for a character offset. */
export function lineColumnAt(text: string, offset: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(offset, text.length));
  const before = text.slice(0, clamped);
  const line = before.split("\n").length;
  const column = clamped - (before.lastIndexOf("\n") + 1) + 1;
  return { line, column };
}

/**
 * Extracts the error position from a JSON.parse message:
 * V8 "… at position 12 (line 3 column 1)", Firefox "… at line 3 column 1 of the JSON data".
 * Returns null when the browser does not report one.
 */
export function jsonErrorPosition(message: string, text: string): JsonErrorPosition | null {
  const lc = /line (\d+) column (\d+)/i.exec(message);
  if (lc) {
    const line = Number(lc[1]);
    const column = Number(lc[2]);
    return { line, column, offset: offsetOf(text, line, column) };
  }
  const pos = /position (\d+)/i.exec(message);
  if (pos) {
    const offset = Math.min(Number(pos[1]), text.length);
    return { offset, ...lineColumnAt(text, offset) };
  }
  return null;
}
