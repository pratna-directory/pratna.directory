/**
 * A root written as separate letters, such as Arabic س-م-ر, Arabic ج ب ن or Proto-Semitic *ś-r-r:
 * two to five pieces split by hyphens or spaces, each a single letter with any marks on it. Gives
 * back the letters, and any * or √ in front, or null for a root written as one piece, such as √gam.
 */
export function rootLetters(form: string): { prefix: string; letters: string[] } | null {
  const [, prefix = "", body = ""] = form.trim().match(/^([*√]*)(.*)$/su) ?? [];
  const letters = body.split(/[\s\-‐‑–]+/u).filter(Boolean);
  if (letters.length < 2 || letters.length > 5) return null;
  const oneLetter = (piece: string) => [...piece.normalize("NFC")].filter((char) => /\p{L}/u.test(char)).length === 1;
  return letters.every(oneLetter) ? { prefix, letters } : null;
}
