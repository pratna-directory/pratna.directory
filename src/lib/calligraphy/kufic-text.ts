/**
 * Arabic text as square Kufic. Each letter has up to four forms (initial, medial, final, isolated) read off a chart of
 * pixel letters, with alternate shapes ("variations") for some. Letters are joined along a shared baseline, right to
 * left, and the word can be set in many versions by choosing different shapes and stretches.
 */
import letters from "../../../data/lipi/calligraphy/kufic-letters.json" with { type: "json" };
import { blank, DOT, FILLED, MAX_SIDE, type Cell, type Grid } from "./kufic.ts";

export type Position = "initial" | "medial" | "final" | "isolated";

/** A letter's shape: rows of "#" and "."; `base` is the row that joins neighbouring letters. */
export interface Glyph {
  rows: string[];
  base: number;
}

interface Group {
  id: string;
  letters: string;
  forms: Partial<Record<Position, Glyph>>;
  alts: Record<Position, Glyph[]>;
}

const GROUPS = new Map<string, Group>((letters.groups as unknown as Group[]).map((group) => [group.id, group]));
// A small hamza of its own: the chart has none. It stands on the line and joins nothing.
const HAMZA: Glyph = { rows: [".##", "##.", ".##"], base: 2 };
GROUPS.set("hamza", { id: "hamza", letters: "ء", forms: { isolated: HAMZA, final: HAMZA }, alts: { initial: [], medial: [], final: [], isolated: [] } });

/** Which group draws a letter, how many dots it has (and whether below), and whether it joins the letter after it. */
interface Letter {
  group: string;
  dots: number;
  below?: boolean;
  /** False for letters that only join the one before them. */
  joinsNext: boolean;
  /** False for a letter that takes no join from the one before it (hamza). */
  joinsPrev?: boolean;
  /** A single dot goes inside the letter's bowl (jim) rather than beside it. */
  inside?: boolean;
  /** A hamza or madda over or under the letter. */
  mark?: Mark;
}

export type Mark = "hamza-above" | "hamza-below" | "madda";

const LETTERS: Record<string, Letter> = {};
const define = (chars: string, group: string, dots = 0, below = false, joinsNext = true) => {
  for (const ch of chars) LETTERS[ch] = { group, dots, below, joinsNext };
};
define("ا", "alef", 0, false, false);
define("أإآٱ", "alef", 0, false, false);
LETTERS["أ"].mark = "hamza-above";
LETTERS["إ"].mark = "hamza-below";
LETTERS["آ"].mark = "madda";
define("ب", "ba", 1, true);
define("ت", "ba", 2);
define("ث", "ba", 3);
define("پ", "ba", 3, true);
define("ج", "jim", 1, true);
LETTERS["ج"].inside = true;
define("چ", "jim", 3, true);
define("ح", "jim");
define("خ", "jim", 1);
define("د", "dal", 0, false, false);
define("ذ", "dal", 1, false, false);
define("ر", "ra", 0, false, false);
define("ز", "ra", 1, false, false);
define("ژ", "ra", 3, false, false);
define("س", "sin");
define("ش", "sin", 3);
define("ص", "sad");
define("ض", "sad", 1);
define("ط", "ta");
define("ظ", "ta", 1);
define("ع", "ayn");
define("غ", "ayn", 1);
define("ف", "fa", 1);
define("ق", "qaf", 2);
define("ك", "kaf");
define("ک", "kaf");
define("گ", "kaf");
define("ل", "lam");
define("م", "mim");
define("ن", "nun", 1);
define("ه", "ha");
define("ة", "ha", 2, false, false);
define("ہ", "ha");
define("ھ", "ha");
define("و", "waw", 0, false, false);
define("ؤ", "waw", 0, false, false);
LETTERS["ؤ"].mark = "hamza-above";
define("ي", "ya", 2, true);
define("ى", "ya");
define("ی", "ya", 2, true);
// On ئ the hamza replaces the dots.
define("ئ", "ya");
LETTERS["ئ"].mark = "hamza-above";
define("ء", "hamza", 0, false, false);
LETTERS["ء"].joinsPrev = false;

/** Marks that are dropped: vowel signs, the stretch bar, and direction marks. */
const IGNORED = /[ً-ٰٟـ‌-‏؜]/g;

/** The letters the generator can set, for showing a keyboard. */
export const KEYBOARD = [
  "ج", "ح", "خ", "ه", "ع", "غ", "ف", "ق", "ث", "ص", "ض",
  "ط", "ك", "م", "ن", "ت", "ا", "ل", "ب", "ي", "س", "ش",
  "د", "ظ", "ز", "و", "ة", "ى", "ر", "ذ", "ء", "ؤ", "ئ", "أ", "إ", "آ",
];

export interface Item {
  /** The letter as typed (for a lam-alef pair, both). */
  text: string;
  group: string;
  position: Position;
  dots: number;
  below: boolean;
  inside: boolean;
  mark?: Mark;
  /** Every shape that can be used here, the plain chart form first. */
  variants: Glyph[];
}

export interface Parsed {
  /** Lines of words; a space is `null`. */
  lines: Array<Array<Item | null>>;
  /** Characters that can't be set. */
  skipped: string[];
  /** All the letters, in reading order. */
  items: Item[];
}

const ALEFS = new Set(["ا", "أ", "إ", "آ", "ٱ"]);

/** The shape of a glyph stretched by `extra` cells at its joining end (initial and medial at the left, final at the right). */
export function stretch(glyph: Glyph, position: Position, extra: number): Glyph | null {
  if (extra === 0) return glyph;
  if (position === "isolated") return null;
  const left = position !== "final";
  const index = left ? 0 : glyph.rows[0].length - 1;
  // The end column may only be the baseline cell, or it can't be repeated without making a wall.
  const column = glyph.rows.map((row) => row[index]);
  if (column.some((cell, y) => (cell === "#") !== (y === glyph.base))) return null;
  return {
    base: glyph.base,
    rows: glyph.rows.map((row, y) => (y === glyph.base ? (left ? "#".repeat(extra) + row : row + "#".repeat(extra)) : left ? ".".repeat(extra) + row : row + ".".repeat(extra))),
  };
}

const MAX_STRETCH = 2;

function variantsOf(group: Group, position: Position): Glyph[] {
  const plain = group.forms[position];
  if (!plain) return [];
  const out: Glyph[] = [];
  // A variation may not hang lower than the plain form does, or letters that sit on the line would drop through it.
  const depth = (glyph: Glyph) => glyph.rows.length - 1 - glyph.base;
  const alts = (group.alts[position] ?? []).filter((alt) => depth(alt) <= depth(plain));
  // The chart's plain lam on its own is a bare bar, the same as alef (رسول would read رسوا): the footed shapes it also
  // shows are the lam, narrowest first, and the bare bar is left out.
  const forms = group.id === "lam" && position === "isolated" && alts.length ? [...alts].sort((a, b) => a.rows[0].length - b.rows[0].length) : [plain, ...alts];
  for (const glyph of forms) {
    for (let extra = 0; extra <= MAX_STRETCH; extra++) {
      const shaped = stretch(glyph, position, extra);
      if (shaped) out.push(shaped);
    }
  }
  return out;
}

/** The form to use when a letter lacks the one it is in. */
const FALLBACK: Record<Position, Position[]> = {
  initial: ["initial", "isolated"],
  medial: ["medial", "initial", "final", "isolated"],
  final: ["final", "isolated"],
  isolated: ["isolated", "final"],
};

export function parse(input: string): Parsed {
  const skipped: string[] = [];
  const lines: Parsed["lines"] = [];
  const items: Item[] = [];
  for (const line of input.replace(IGNORED, "").split(/\r?\n/)) {
    const out: Array<Item | null> = [];
    for (const word of line.split(/\s+/)) {
      if (!word) continue;
      // Letters first, with lam + alef drawn as one.
      const cells: Array<{ text: string; letter: Letter }> = [];
      const chars = [...word];
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        if (ch === "ل" && i + 1 < chars.length && ALEFS.has(chars[i + 1])) {
          cells.push({ text: ch + chars[i + 1], letter: { group: "lam-alef", dots: 0, joinsNext: false } });
          i++;
          continue;
        }
        const letter = LETTERS[ch];
        if (letter) cells.push({ text: ch, letter });
        else if (!/[\p{P}\p{S}\d]/u.test(ch)) skipped.push(ch);
      }
      cells.forEach((cell, i) => {
        const joinedBefore = i > 0 && cells[i - 1].letter.joinsNext && cell.letter.joinsPrev !== false;
        const joinsAfter = cell.letter.joinsNext && i + 1 < cells.length && cells[i + 1].letter.joinsPrev !== false;
        const wanted: Position = joinedBefore ? (joinsAfter ? "medial" : "final") : joinsAfter ? "initial" : "isolated";
        const group = GROUPS.get(cell.letter.group)!;
        const position = FALLBACK[wanted].find((candidate) => group.forms[candidate]) ?? "isolated";
        const item: Item = { text: cell.text, group: group.id, position, dots: cell.letter.dots, below: !!cell.letter.below, inside: !!cell.letter.inside, mark: cell.letter.mark, variants: variantsOf(group, position) };
        out.push(item);
        items.push(item);
      });
      out.push(null);
    }
    out.pop();
    lines.push(out);
  }
  return { lines, skipped: [...new Set(skipped)], items };
}

/** A dot's place in a glyph's own rows and columns; rows above the glyph are negative, below it past the last row. */
export interface DotCell {
  col: number;
  row: number;
}

/** A cell of a dot or mark, with what to put there. */
export interface MarkCell extends DotCell {
  value: Cell;
}

const inkAt = (glyph: Glyph, row: number, col: number) => glyph.rows[row]?.[col] === "#";

/** The columns of a letter's body: those with ink off the joining row (a plain stroke is all body), and their middle. */
function bodyOf(glyph: Glyph) {
  const width = glyph.rows[0].length;
  let body = [...Array(width).keys()].filter((col) => glyph.rows.some((row, r) => r !== glyph.base && row[col] === "#"));
  if (!body.length) body = [...Array(width).keys()];
  return { centre: Math.floor((body[0] + body[body.length - 1]) / 2), width: body[body.length - 1] - body[0] + 1 };
}

/** The rows of ink in the columns from `from` to `to`. */
function inkRowsIn(glyph: Glyph, from: number, to: number): number[] {
  const rows: number[] = [];
  for (let col = Math.max(0, from); col <= Math.min(glyph.rows[0].length - 1, to); col++) glyph.rows.forEach((row, r) => row[col] === "#" && rows.push(r));
  return rows;
}

/**
 * The empty cell in a letter's bowl: lowest one with ink above and below it in its column (jim's counter), nearest the
 * middle of the body. Null where the shape has none.
 */
function bowlCell(glyph: Glyph): DotCell | null {
  const { centre } = bodyOf(glyph);
  let best: DotCell | null = null;
  for (let row = 1; row < glyph.rows.length - 1; row++) {
    for (let col = 0; col < glyph.rows[0].length; col++) {
      if (inkAt(glyph, row, col)) continue;
      const above = glyph.rows.slice(0, row).some((r) => r[col] === "#");
      const below = glyph.rows.slice(row + 1).some((r) => r[col] === "#");
      if (!above || !below) continue;
      if (!best || row > best.row || (row === best.row && Math.abs(col - centre) < Math.abs(best.col - centre))) best = { col, row };
    }
  }
  return best;
}

/**
 * Where a letter's dots go. They sit over (or under) the letter's body, not its joining stub, one empty cell clear of
 * the ink in their own columns, so a tall letter's dots don't float and a long stub doesn't pull them sideways. With
 * `inside`, a lone dot goes in the letter's bowl if it has one.
 */
export function dotsFor(glyph: Glyph, count: number, below: boolean, inside = false): DotCell[] {
  if (count <= 0) return [];
  if (inside && count === 1) {
    const bowl = bowlCell(glyph);
    if (bowl) return [bowl];
  }
  const { centre, width: bodyWidth } = bodyOf(glyph);
  const columns = count === 1 ? [0] : count === 2 ? [-1, 1] : bodyWidth >= 5 ? [-2, 0, 2] : [-1, 1, 0];
  const cols = columns.map((offset) => centre + offset);
  // Ink one column either side counts too, so a dot between two teeth rises clear of them.
  const near = inkRowsIn(glyph, Math.min(...cols) - 1, Math.max(...cols) + 1);
  const edge = below ? (near.length ? Math.max(...near) : glyph.rows.length - 1) : near.length ? Math.min(...near) : 0;
  const row = below ? edge + 2 : edge - 2;
  // Three dots on a narrow body make a triangle: the apex is one cell further out.
  return columns.map((offset, i) => ({ col: centre + offset, row: count === 3 && bodyWidth < 5 && i === 2 ? row + (below ? 1 : -1) : row }));
}

/** The hamza, a small "ء" two cells wide and three tall (the madda is one row), as cells from its top left. */
const HAMZA_MARK: Array<[number, number]> = [[0, 0], [1, 0], [0, 1], [0, 2], [1, 2]];
const MADDA: Array<[number, number]> = [[0, 0], [1, 0]];

/** Where a hamza or madda goes: over the body of the letter (or under it), one empty cell clear of the ink there. */
export function markFor(glyph: Glyph, mark: Mark): DotCell[] {
  const { centre } = bodyOf(glyph);
  const left = centre - 1;
  const shape = mark === "madda" ? MADDA : HAMZA_MARK;
  const height = mark === "madda" ? 1 : 3;
  const near = inkRowsIn(glyph, left - 1, left + 2);
  if (mark === "hamza-below") {
    const edge = near.length ? Math.max(...near) : glyph.rows.length - 1;
    return shape.map(([dx, dy]) => ({ col: left + dx, row: edge + 2 + dy }));
  }
  const edge = near.length ? Math.min(...near) : 0;
  return shape.map(([dx, dy]) => ({ col: left + dx, row: edge - 1 - height + dy }));
}

/** Everything drawn round a letter besides its own strokes: dots (as dots) and hamza or madda (as strokes). */
export function marksOf(glyph: Glyph, item: Pick<Item, "dots" | "below" | "inside" | "mark">): MarkCell[] {
  const out: MarkCell[] = dotsFor(glyph, item.dots, item.below, item.inside).map((cell) => ({ ...cell, value: DOT }));
  if (item.mark) out.push(...markFor(glyph, item.mark).map((cell) => ({ ...cell, value: FILLED as Cell })));
  return out;
}

export interface ComposeOptions {
  /** Empty cells between letters that don't join. */
  gap?: number;
  /** Empty cells for a space. */
  space?: number;
  /** Empty cells between lines. */
  lineGap?: number;
  /** Draw the dots, and the hamza and madda. */
  dots?: boolean;
  /** The widest a line may be before it breaks at a space (default: what fits the grid, less its margins). */
  maxWidth?: number;
}

/**
 * The grid for a parsed text. `choices[i]` picks which variant of letter i (in reading order) to use, 0 being the
 * plain chart form; a missing or too-large choice means 0.
 */
export function compose(parsed: Parsed, choices: ArrayLike<number> = [], options: ComposeOptions = {}): Grid {
  const { gap = 1, space = 3, lineGap = 3, dots = true } = options;
  const margin = 1;
  const maxWidth = options.maxWidth ?? MAX_SIDE - 2 * margin;
  interface Placed {
    x0: number;
    glyph: Glyph;
    item: Item;
  }
  /** A letter with the shape chosen for it, or null for a space. */
  type Slot = { item: Item; glyph: Glyph } | null;
  interface Line {
    placed: Placed[];
    width: number;
    above: number;
    below: number;
  }

  // The shapes, chosen in reading order.
  let index = 0;
  const read = (line: Array<Item | null>): Slot[] =>
    line.map((item) => {
      if (!item) return null;
      const pick = choices[index++] ?? 0;
      return { item, glyph: item.variants[pick < item.variants.length ? Math.max(0, pick) : 0] };
    });

  /** A line of slots set from the right edge going left, so x is 0 at the right and negative after. */
  const lay = (slots: Slot[]) => {
    const placed: Placed[] = [];
    let cursor = 0;
    let previous: Item | null = null;
    for (const slot of slots) {
      if (!slot) {
        cursor -= space;
        previous = null;
        continue;
      }
      const joined = slot.item.position === "medial" || slot.item.position === "final";
      if (previous && !joined) cursor -= gap;
      cursor -= slot.glyph.rows[0].length;
      placed.push({ x0: cursor, glyph: slot.glyph, item: slot.item });
      previous = slot.item;
    }
    return { placed, width: -cursor };
  };

  /** A line broken at its spaces into lines that fit; a word wider than the limit is kept whole, on a line of its own. */
  const wrap = (slots: Slot[]): Slot[][] => {
    const lines: Slot[][] = [];
    let rest = slots;
    while (rest.length && lay(rest).width > maxWidth) {
      let cut = -1;
      for (let i = 0; i < rest.length; i++) {
        if (rest[i]) continue;
        if (lay(rest.slice(0, i)).width > maxWidth) {
          // Nothing before this space fits: the first word is too long, so it goes as it is.
          if (cut < 0) cut = i;
          break;
        }
        cut = i;
      }
      if (cut < 0) break;
      const head = rest.slice(0, cut);
      if (head.some(Boolean)) lines.push(head);
      rest = rest.slice(cut + 1);
      while (rest.length && !rest[0]) rest = rest.slice(1);
    }
    if (rest.some(Boolean) || !lines.length) lines.push(rest);
    return lines;
  };

  const built: Line[] = parsed.lines
    .flatMap((line) => wrap(read(line)))
    .map((slots) => {
      const { placed, width } = lay(slots);
      let above = 0;
      let below = 0;
      for (const { glyph, item } of placed) {
        above = Math.max(above, glyph.base);
        below = Math.max(below, glyph.rows.length - 1 - glyph.base);
        if (dots) {
          for (const cell of marksOf(glyph, item)) {
            above = Math.max(above, glyph.base - cell.row);
            below = Math.max(below, cell.row - glyph.base);
          }
        }
      }
      return { placed, width, above, below };
    });

  // The grid is as big as the work needs, even past what the editor holds: cutting it off would lose letters unseen.
  const widest = Math.max(1, ...built.map((line) => line.width));
  const w = widest + 2 * margin;
  let h = margin;
  const tops: number[] = [];
  built.forEach((line, i) => {
    tops.push(h + line.above);
    h += line.above + 1 + line.below + (i < built.length - 1 ? lineGap : 0);
  });
  h += margin;

  const grid = blank(w, h);
  const set = (x: number, y: number, value: Cell, onlyEmpty = false) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    if (onlyEmpty && grid.cells[y * w + x] !== 0) return;
    grid.cells[y * w + x] = value;
  };
  built.forEach((line, i) => {
    // Lines are centred.
    const shift = Math.floor((w - line.width) / 2) + line.width;
    const base = tops[i];
    for (const { x0, glyph } of line.placed) {
      glyph.rows.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) if (row[c] === "#") set(shift + x0 + c, base - glyph.base + r, FILLED);
      });
    }
    if (!dots) return;
    for (const { x0, glyph, item } of line.placed) {
      for (const cell of marksOf(glyph, item)) set(shift + x0 + cell.col, base - glyph.base + cell.row, cell.value, true);
    }
  });
  return grid;
}

/** Whether a grid from `compose` fits the editor, which holds at most MAX_SIDE cells either way. */
export const fitsEditor = (grid: Grid) => grid.w <= MAX_SIDE && grid.h <= MAX_SIDE;

/** A small stable number from two integers, for choosing without a random source. */
function mix(a: number, b: number): number {
  let h = Math.imul(a + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  return (h ^ (h >>> 12)) >>> 0;
}

/**
 * Up to `count` different versions of the text: the first is the plain chart forms, the rest vary the shapes and
 * stretches. Each is the list of choices to pass to `compose`.
 */
export function versions(parsed: Parsed, count = 24, options: ComposeOptions = {}): number[][] {
  const sizes = parsed.items.map((item) => item.variants.length);
  const out: number[][] = [sizes.map(() => 0)];
  const seen = new Set([key(compose(parsed, out[0], options))]);
  for (let seed = 1; seed < 600 && out.length < count; seed++) {
    const choice = sizes.map((size, i) => (size <= 1 ? 0 : mix(seed, i) % size));
    const id = key(compose(parsed, choice, options));
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(choice);
  }
  return out;
}

const key = (grid: Grid) => `${grid.w}x${grid.h}:${grid.cells.join("")}`;
