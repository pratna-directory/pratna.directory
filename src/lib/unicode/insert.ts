/** Puts text in place of a field's selection, or at its cursor, and says where the cursor goes after it. */
export function insertText(value: string, start: number | null, end: number | null, text: string): { value: string; caret: number } {
  const from = Math.max(0, Math.min(start ?? value.length, value.length));
  const to = Math.max(from, Math.min(end ?? from, value.length));
  return { value: value.slice(0, from) + text + value.slice(to), caret: from + text.length };
}

/** The most recent first, without repeats, at most `limit` of them. */
export function remember(recent: number[], cp: number, limit = 16): number[] {
  return [cp, ...recent.filter((each) => each !== cp)].slice(0, limit);
}
