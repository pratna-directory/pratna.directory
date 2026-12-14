/**
 * Maurice Robinson's ASCII transcription of Greek, as his electronic texts use it (the Scrivener 1894 Textus
 * Receptus): lowercase Latin letters for Greek ones, y for θ, c for χ, q for ψ, x for ξ, v for final sigma. The
 * texts are unaccented, so the Greek is too.
 */
const LETTERS: Record<string, string> = {
  a: "α", b: "β", g: "γ", d: "δ", e: "ε", z: "ζ", h: "η", y: "θ", i: "ι", k: "κ", l: "λ", m: "μ", n: "ν",
  x: "ξ", o: "ο", p: "π", r: "ρ", s: "σ", v: "ς", t: "τ", u: "υ", f: "φ", c: "χ", q: "ψ", w: "ω",
};

export function robinsonToGreek(text: string): string {
  return text
    .toLowerCase()
    .replace(/[a-z]/g, (letter) => LETTERS[letter] ?? letter)
    // A medial sigma written at a word's end, as some lines do, is final.
    .replace(/σ(?=[\s.,;:·]|$)/g, "ς");
}
