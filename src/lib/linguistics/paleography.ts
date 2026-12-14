/**
 * Script-level rendering decisions: which Arabic-script style applies, how Manuel de Codage
 * becomes hieroglyphic quadrats, and how mixed left-to-right and right-to-left text stays in order.
 */
import { FIRST_SIGN_CODE_POINT, GARDINER_CODES } from "./gardiner-signs.ts";

// ---------------------------------------------------------------------------
// Perso-Arabic and Classical Arabic
// ---------------------------------------------------------------------------

/**
 * Persian and Urdu are always Nastaʿlīq (Gulzar, with its anti-clipping rules), even when the
 * data tags them with the generic "Arab" script. Arabic proper is Naskh (Amiri).
 */
export function resolveArabicScript(lang?: string, script?: string): "Aran" | "Arab" | null {
  const language = lang?.toLowerCase();
  if (language === "fa" || language === "ur" || script === "Aran") return "Aran";
  if (language === "ar" || script === "Arab") return "Arab";
  return null;
}

// ---------------------------------------------------------------------------
// Direction
// ---------------------------------------------------------------------------

/** Hebrew through Arabic Extended, their presentation forms, and the historic RTL block. */
export const RTL_CHARS = String.raw`֐-ࣿיִ-﷿ﹰ-﻿\u{10800}-\u{10FFF}`;
const STARTS_RTL = new RegExp(`^[^\\p{L}]*[${RTL_CHARS}]`, "u");

const LRM = "‎";
const LRI = "⁦";
const RLI = "⁧";
const PDI = "⁩";

export function textDirection(text: string): "ltr" | "rtl" {
  return STARTS_RTL.test(text) ? "rtl" : "ltr";
}

/**
 * Joins an etymological chain into one plain string that reads left to right, whatever the
 * direction of each step. Each step is isolated, so its punctuation can't jump across the line:
 * *mrgás → 𐭬𐭥𐭫𐭥 → مرغ → মোরগ
 */
export function formatBidiChain(steps: string[], separator = " → "): string {
  const isolated = steps.map((step) => `${textDirection(step) === "rtl" ? RLI : LRI}${step}${PDI}`);
  return `${LRI}${isolated.join(`${LRM}${separator}${LRM}`)}${PDI}`;
}

// ---------------------------------------------------------------------------
// Manuel de Codage
// ---------------------------------------------------------------------------

export type QuadratNode =
  | { kind: "sign"; code: string; char: string | null }
  | { kind: "stack"; children: QuadratNode[] }
  | { kind: "row"; children: QuadratNode[] }
  | { kind: "cartouche"; children: QuadratNode[] };

export interface ParsedMdc {
  nodes: QuadratNode[];
  /** Codes with no known sign. They render as their code rather than vanishing. */
  unknownSigns: string[];
}

/** MdC's phonetic shorthand. Case matters: h is O4 but H is V28. */
const PHONETIC_SIGNS: Record<string, string> = {
  A: "G1",
  i: "M17",
  y: "Z4",
  a: "D36",
  w: "G43",
  W: "Z7",
  b: "D58",
  p: "Q3",
  f: "I9",
  m: "G17",
  M: "Aa15",
  n: "N35",
  N: "S3",
  r: "D21",
  h: "O4",
  H: "V28",
  x: "Aa1",
  X: "F32",
  z: "O34",
  s: "S29",
  S: "N37",
  q: "N29",
  k: "V31",
  g: "W11",
  t: "X1",
  T: "V13",
  d: "D46",
  D: "I10",
  // Common logograms and biliterals
  ms: "F31",
  mn: "Y5",
  nb: "V30",
  nfr: "F35",
  Htp: "R4",
  anx: "S34",
  ra: "N5",
  Dd: "R11",
  xpr: "L1",
  pr: "O1",
  nTr: "R8",
  Hm: "U36",
  kA: "D28",
  bA: "G29",
  ib: "F34",
  wr: "G36",
};

let signsByCode: Map<string, string> | undefined;

function gardinerSign(code: string): string | null {
  if (!signsByCode) {
    signsByCode = new Map(
      GARDINER_CODES.map((gardiner, index) => [gardiner, String.fromCodePoint(FIRST_SIGN_CODE_POINT + index)])
    );
  }
  return signsByCode.get(code.toUpperCase()) ?? null;
}

const MDC_TOKENS = /[-:*&()]|<\d?|\d?>|!+|\s+|[^-:*&()<>!\s]+/g;
const SEPARATOR = /^(-|!+|\s+)$/;

export function parseMdc(mdc: string): ParsedMdc {
  const tokens = mdc.match(MDC_TOKENS) ?? [];
  const unknownSigns: string[] = [];
  let position = 0;

  const skipSeparators = () => {
    while (position < tokens.length && SEPARATOR.test(tokens[position])) position++;
  };

  const parseAtom = (): QuadratNode | null => {
    const token = tokens[position];
    if (token === undefined || /^(:|\*|&|\)|\d?>)$/.test(token)) return null;
    position++;
    if (token === "(") {
      const inner = parseVertical();
      if (tokens[position] === ")") position++;
      return inner;
    }
    const code = PHONETIC_SIGNS[token] ?? token;
    const char = gardinerSign(code);
    if (!char) unknownSigns.push(token);
    return { kind: "sign", code, char };
  };

  const parseJoined = (joiners: RegExp, next: () => QuadratNode | null, kind: "row" | "stack") => {
    const first = next();
    if (!first) return null;
    const children = [first];
    while (tokens[position] !== undefined && joiners.test(tokens[position])) {
      position++;
      const child = next();
      if (child) children.push(child);
    }
    return children.length === 1 ? first : ({ kind, children } as QuadratNode);
  };

  // "*" binds tighter than ":", so p:t*H is p above the pair t*H.
  const parseHorizontal = () => parseJoined(/^[*&]$/, parseAtom, "row");
  const parseVertical = (): QuadratNode | null => parseJoined(/^:$/, parseHorizontal, "stack");

  const parseSequence = (inCartouche: boolean): QuadratNode[] => {
    const nodes: QuadratNode[] = [];
    for (;;) {
      skipSeparators();
      const token = tokens[position];
      if (token === undefined) return nodes;
      if (/^\d?>$/.test(token)) {
        position++;
        if (inCartouche) return nodes;
      } else if (/^<\d?$/.test(token)) {
        position++;
        nodes.push({ kind: "cartouche", children: parseSequence(true) });
      } else {
        const node = parseVertical();
        if (node) nodes.push(node);
        else position++; // A stray joiner: skip it rather than fail the whole string.
      }
    }
  };

  return { nodes: parseSequence(false), unknownSigns };
}

/** The signs in reading order, with no layout. */
export function flattenSigns(nodes: QuadratNode[]): string {
  return nodes
    .map((node) => (node.kind === "sign" ? (node.char ?? "") : flattenSigns(node.children)))
    .join("");
}

const VERTICAL_JOINER = "\u{13430}";
const HORIZONTAL_JOINER = "\u{13431}";
const BEGIN_SEGMENT = "\u{13437}";
const END_SEGMENT = "\u{13438}";

function unicodeOf(node: QuadratNode, nested: boolean): string {
  if (node.kind === "sign") return node.char ?? "�";
  if (node.kind === "cartouche") return node.children.map((child) => unicodeOf(child, false)).join("");
  const joiner = node.kind === "stack" ? VERTICAL_JOINER : HORIZONTAL_JOINER;
  const body = node.children.map((child) => unicodeOf(child, true)).join(joiner);
  // Segments are always explicit, so the grouping never depends on joiner precedence.
  return nested ? `${BEGIN_SEGMENT}${body}${END_SEGMENT}` : body;
}

/** The Unicode 12+ encoding of an MdC string, using Egyptian format controls. */
export function mdcToUnicodeQuadrats(mdc: string): string {
  return parseMdc(mdc)
    .nodes.map((node) => unicodeOf(node, false))
    .join("");
}

// ---------------------------------------------------------------------------
// Quadrat layout
// ---------------------------------------------------------------------------

export type QuadratLayout =
  | { kind: "sign"; char: string; code: string; scale: number }
  | { kind: "stack" | "row" | "cartouche"; scale: number; children: QuadratLayout[] };

/** Signs in a block shrink so that the whole block fills one text-height square. */
function layoutOf(node: QuadratNode, scale: number, insideStack: boolean): QuadratLayout {
  if (node.kind === "sign") {
    return { kind: "sign", char: node.char ?? node.code, code: node.code, scale };
  }
  if (node.kind === "cartouche") {
    return { kind: "cartouche", scale, children: node.children.map((child) => layoutOf(child, 0.8, false)) };
  }
  const count = node.children.length;
  // A stack shares its height evenly. A row inside one is already small enough; a row on its own
  // shares its width, though less than evenly because most signs are narrower than they are tall.
  const childScale = node.kind === "stack" ? 1 / count : insideStack ? 1 : Math.max(0.5, 1 / (count * 0.7));
  return {
    kind: node.kind,
    scale,
    children: node.children.map((child) => layoutOf(child, childScale, node.kind === "stack")),
  };
}

export function mdcToQuadratLayout(mdc: string): QuadratLayout[] {
  return parseMdc(mdc).nodes.map((node) => layoutOf(node, 1, false));
}

/**
 * Block arrangements for words in the data, keyed by their linear sign string. The tests check
 * that each arrangement contains exactly the signs of its key.
 */
export const EGYPTIAN_WORD_LAYOUTS: Record<string, string> = {
  "𓊪𓏏𓎛𓊵𓏏𓊪": "p:t*H-R4-t:p", // Ptah-hotep
  "𓇋𓏠𓈖𓊵𓏏𓊪": "i-mn:n-R4-t:p", // Imen-hotep
};

// ---------------------------------------------------------------------------
// Citations
// ---------------------------------------------------------------------------

/** The Thesaurus Linguae Aegyptiae's lemma page. Its IDs are numeric; a leading "W" is dropped. */
export function tlaLemmaUrl(lemmaId: string): string | null {
  const id = lemmaId.trim().replace(/^W/i, "");
  return /^[0-9A-Za-z]+$/.test(id) ? `https://thesaurus-linguae-aegyptiae.de/lemma/${id}` : null;
}
