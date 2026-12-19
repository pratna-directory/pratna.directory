/**
 * A verse as a picture to share: its text in the columns the reader shows, its reference, and the site's mark, drawn
 * on a canvas. The text is read from the verse's row on the page, with the fonts the browser chose for it, so each
 * script looks as it does there, and the canvas shapes it as the page does.
 */
import { LOGOTYPE_HEIGHT, LEFT, PRATNA_PATHS, PRATNA_WIDTH, SIDE, STROKE_WIDTH, TOP, strokesFor } from "@/components/brand/marks";

export type CardShape = "portrait" | "square";
export type CardTheme = "light" | "dark";

/** How a run of text is set: sizes are in units of the card's text size, as the page's are of its own. */
interface RunStyle {
  family: string;
  /** "italic 600", or "" for upright regular. */
  face: string;
  size: number;
  spacing: number;
  opacity: number;
  raised: boolean;
}
interface Run {
  text: string;
  style: RunStyle;
}
/** What can't be broken over two lines: a word with the space after it, or a single Han character. */
interface Word {
  runs: Run[];
  width: number;
  /** Without the space after it, for the end of a line. */
  bare: number;
}
export interface CardColumn {
  id: string;
  lang: string;
  rtl: boolean;
  lineHeight: number;
  paragraphs: Run[][];
}
export interface CardCitation {
  main: string;
  /** Under it, smaller: the reference in English, for a reader using the site in English. */
  sub?: string;
}

export const CARD_WIDTH = 1080;
const HEIGHTS: Record<CardShape, number> = { portrait: 1350, square: 1080 };
/** The picture's height in px, 4K: the card is laid out in the units above and drawn larger. */
const PICTURE_HEIGHT = 3840;
const MARGIN = 88;
/** The site's two themes, from src/styles/typography.css. */
const THEMES: Record<CardTheme, { ground: string; ink: string; muted: string; accent: string; line: string }> = {
  light: { ground: "#FDFCF7", ink: "#1A1715", muted: "#78716C", accent: "#4B0101", line: "#E7E5E4" },
  dark: { ground: "#01014B", ink: "#DCDBE6", muted: "#B0B0C8", accent: "#FDFCF7", line: "#23235F" },
};

/** The page's text size that the card's stands for, in px. */
const PAGE_SIZE = 17;
const LARGEST = 60;
const SMALLEST = 24;
/** Words are measured once at this size; their widths at any other are in proportion. */
const MEASURED_AT = 100;

const BY_CHARACTER = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Cuneiform}]/u;
const NOT_FIRST = /[\p{M}\p{Pe}\p{Pf}、。，．：；？！…།]/u;
const NOT_LAST = /[\p{Ps}\p{Pi}]/u;
/** Scripts with an italic or a bold of their own; any other, Bengali above all, stays upright and regular. */
const SLANTS = /[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u;

// --- Reading the row -------------------------------------------------------------------------

/** The text of one column's paragraph, as runs with the styles the page gives them. */
export function readColumn(id: string, paragraph: HTMLElement): CardColumn {
  const base = getComputedStyle(paragraph);
  const paragraphs: Run[][] = [[]];
  /** Lines that begin with a note's mark: the translation's footnotes, which follow its text. */
  const notes = new Set<Run[]>();
  const visit = (node: Node, opacity: number, raised: boolean) => {
    if (node instanceof HTMLBRElement) paragraphs.push([]);
    else if (node instanceof Text) {
      const text = node.data.replace(/[ \t\r\n\f]+/g, " ");
      if (!text) return;
      const css = getComputedStyle(node.parentElement!);
      const size = parseFloat(css.fontSize);
      const slants = SLANTS.test(text);
      paragraphs.at(-1)!.push({
        text,
        style: {
          family: css.fontFamily,
          face: slants ? `${css.fontStyle === "italic" ? "italic " : ""}${css.fontWeight}` : "",
          size: size / PAGE_SIZE,
          spacing: (parseFloat(css.letterSpacing) || 0) / size,
          opacity,
          raised,
        },
      });
    } else if (node instanceof HTMLElement) {
      // Raised letters are the Sāmaveda's accents, part of its text; elsewhere they point to notes the card lacks.
      const sup = node.tagName === "SUP";
      if (sup && !/^sa\b/.test(paragraph.lang)) {
        const line = paragraphs.at(-1)!;
        if (paragraphs.length > 1 && !line.some((run) => run.text.trim())) notes.add(line);
        return;
      }
      const own = node === paragraph ? 1 : parseFloat(getComputedStyle(node).opacity);
      node.childNodes.forEach((child) => visit(child, opacity * own, raised || sup));
    }
  };
  visit(paragraph, 1, false);
  return {
    id,
    lang: paragraph.lang,
    rtl: base.direction === "rtl",
    lineHeight: (parseFloat(base.lineHeight) || parseFloat(base.fontSize) * 1.6) / parseFloat(base.fontSize),
    paragraphs: paragraphs.filter((runs) => !notes.has(runs) && runs.some((run) => run.text.trim())),
  };
}

// --- Laying out ------------------------------------------------------------------------------

const fontOf = (style: RunStyle, size: number) => `${style.face} ${size * style.size}px ${style.family}`.trim();

function setRun(ctx: CanvasRenderingContext2D, style: RunStyle, size: number) {
  ctx.font = fontOf(style, size);
  ctx.letterSpacing = `${style.spacing * style.size * size}px`;
}

function measure(ctx: CanvasRenderingContext2D, runs: Run[], size: number): number[] {
  return runs.map((run) => {
    setRun(ctx, run.style, size);
    return ctx.measureText(run.text).width;
  });
}

const sum = (numbers: number[]) => numbers.reduce((total, each) => total + each, 0);

/** Runs of one style set together, so letters join across words, and the last space dropped. */
function joined(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const run of runs) {
    const last = out.at(-1);
    if (last?.style === run.style) last.text += run.text;
    else out.push({ ...run });
  }
  if (out.length) out.at(-1)!.text = out.at(-1)!.text.trimEnd();
  return out;
}

function breaksBetween(a: string, b: string): boolean {
  if (NOT_FIRST.test(b) || b === " ") return false;
  if (a === " " || a === "​" || a === "་") return true;
  if (/[-‐–—]/.test(a)) return /\p{L}/u.test(b);
  return (BY_CHARACTER.test(a) || BY_CHARACTER.test(b)) && !NOT_LAST.test(a);
}

function wordsOf(ctx: CanvasRenderingContext2D, runs: Run[]): Word[] {
  const words: Run[][] = [[]];
  let before = "";
  for (const run of runs) {
    let fresh = true;
    for (const character of run.text) {
      if (before && breaksBetween(before, character)) {
        words.push([]);
        fresh = true;
      }
      const word = words.at(-1)!;
      if (fresh) word.push({ text: character, style: run.style });
      else word.at(-1)!.text += character;
      fresh = false;
      before = character;
    }
  }
  return words.map((word) => ({ runs: word, width: sum(measure(ctx, word, MEASURED_AT)), bare: sum(measure(ctx, joined(word), MEASURED_AT)) }));
}

/** The words in lines no wider than the card's text, or null where a word alone is wider. */
function wrap(paragraphs: Word[][], size: number, width: number): Word[][] | null {
  const room = (width * MEASURED_AT) / size;
  const lines: Word[][] = [];
  for (const words of paragraphs) {
    let used = Infinity;
    for (const word of words) {
      if (word.bare > room && size > SMALLEST) return null;
      if (used + word.bare > room) {
        lines.push([]);
        used = 0;
      }
      lines.at(-1)!.push(word);
      used += word.width;
    }
  }
  return lines;
}

// --- Drawing ---------------------------------------------------------------------------------

/** The site's own text font, for the reference. */
const siteFamily = () => getComputedStyle(document.body).fontFamily;

/** Loads what the card is drawn with: the page loads a font's part only once it shows a letter from it. */
export async function loadCardFonts(columns: CardColumn[], citation: CardCitation): Promise<void> {
  const runs = columns.flatMap((column) => column.paragraphs.flat());
  await Promise.allSettled([
    ...runs.map((run) => document.fonts.load(fontOf(run.style, 20), run.text)),
    document.fonts.load(`20px ${siteFamily()}`, `${citation.main}${citation.sub ?? ""}`),
  ]);
  await document.fonts.ready;
}

/** The mark 古 and প্রত্ন beside it, ending at `right` and standing on `bottom`; returns their width. */
function drawMark(ctx: CanvasRenderingContext2D, right: number, bottom: number, colour: string): number {
  const glyph = 62 / (SIDE * 2);
  const logo = 46 / LOGOTYPE_HEIGHT;
  const gap = 20;
  const width = SIDE * glyph + gap + PRATNA_WIDTH * logo;
  ctx.save();
  ctx.translate(right - width, bottom - SIDE * 2 * glyph);
  ctx.save();
  ctx.scale(glyph, glyph);
  ctx.translate(-LEFT, -TOP);
  ctx.strokeStyle = colour;
  ctx.lineWidth = STROKE_WIDTH.small;
  for (const stroke of strokesFor("small")) ctx.stroke(new Path2D(stroke.d));
  ctx.restore();
  ctx.translate(SIDE * glyph + gap, (62 - 46) / 2);
  ctx.scale(logo, logo);
  ctx.fillStyle = colour;
  for (const d of PRATNA_PATHS) ctx.fill(new Path2D(d), "evenodd");
  ctx.restore();
  return width;
}

/** 古 large and faint at the card's centre, behind the text. */
function drawWatermark(ctx: CanvasRenderingContext2D, height: number, colour: string) {
  const scale = (height * 0.5) / (SIDE * 2);
  // One path, so the strokes don't show darker where they cross.
  const glyph = new Path2D(strokesFor("display").map((stroke) => stroke.d).join(""));
  ctx.save();
  ctx.translate(CARD_WIDTH / 2, height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-(LEFT + SIDE / 2), -(TOP + SIDE));
  ctx.globalAlpha = 0.06;
  ctx.strokeStyle = colour;
  ctx.lineWidth = STROKE_WIDTH.display;
  ctx.stroke(glyph);
  ctx.restore();
}

/** Draws the card; true where the text was too long even at the smallest size, and its end is cut. */
export function drawCard(
  canvas: HTMLCanvasElement,
  { columns, citation, shape, theme }: { columns: CardColumn[]; citation: CardCitation; shape: CardShape; theme: CardTheme }
): boolean {
  const colours = THEMES[theme];
  const height = HEIGHTS[shape];
  const scale = PICTURE_HEIGHT / height;
  canvas.width = Math.round(CARD_WIDTH * scale);
  canvas.height = PICTURE_HEIGHT;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.fillStyle = colours.ground;
  ctx.fillRect(0, 0, CARD_WIDTH, height);
  drawWatermark(ctx, height, colours.accent);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  // The foot: a rule, the reference under it on the left, the mark on the right.
  const foot = height - MARGIN + 16;
  const rule = foot - 62 - 36;
  ctx.fillStyle = colours.line;
  ctx.fillRect(MARGIN, rule, CARD_WIDTH - MARGIN * 2, 2);
  const room = CARD_WIDTH - MARGIN * 2 - drawMark(ctx, CARD_WIDTH - MARGIN, foot, colours.accent) - 40;
  const cite = (text: string, largest: number, baseline: number, colour: string) => {
    const family = siteFamily();
    ctx.font = `${largest}px ${family}`;
    ctx.font = `${Math.min(largest, (largest * room) / ctx.measureText(text).width)}px ${family}`;
    ctx.fillStyle = colour;
    ctx.fillText(text, MARGIN, baseline);
  };
  cite(citation.main, 34, foot - (citation.sub ? 36 : 20), colours.accent);
  if (citation.sub) cite(citation.sub, 24, foot - 2, colours.muted);

  // The text: as large as fits, but smaller where that keeps the verse's own lines whole.
  const width = CARD_WIDTH - MARGIN * 2;
  const space = rule - 44 - MARGIN;
  const blocks = columns.map((column) => {
    setLanguage(ctx, column);
    return { column, size: Math.max(...column.paragraphs.flat().map((run) => run.style.size)), words: column.paragraphs.map((runs) => wordsOf(ctx, runs)) };
  });
  type Layout = { size: number; lines: Word[][][] };
  const layOut = (size: number): Layout | null => {
    const lines = blocks.map((block) => wrap(block.words, size, width));
    return lines.every((each) => each !== null) ? { size, lines } : null;
  };
  const lineHeight = (place: number, size: number) => size * blocks[place].size * blocks[place].column.lineHeight;
  const gap = (size: number) => size * 0.8;
  const heightOf = ({ size, lines }: Layout) => sum(lines.map((each, place) => each.length * lineHeight(place, size))) + gap(size) * (lines.length - 1);
  const whole = ({ lines }: Layout) => lines.every((each, place) => each.length === blocks[place].words.length);

  let layout: Layout | null = null;
  for (let size = LARGEST; size >= SMALLEST; size -= 1) {
    if (layout && size < Math.max(32, layout.size * 0.7)) break;
    const tried = layOut(size);
    if (!tried || heightOf(tried) > space) continue;
    if (whole(tried)) {
      layout = tried;
      break;
    }
    layout ??= tried;
  }
  let cut = false;
  if (!layout) {
    // Too long at any size: the longest column loses its last line until the rest fits.
    layout = layOut(SMALLEST)!;
    const shortened = new Set<Word[][]>();
    while (heightOf(layout) > space) {
      const longest = layout.lines.reduce((most, each) => (each.length > most.length ? each : most));
      if (longest.length < 2) break;
      longest.pop();
      shortened.add(longest);
    }
    for (const lines of shortened) {
      const last = lines.at(-1)!;
      if (last.length > 1) last.pop();
      const end = joined(last.flatMap((word) => word.runs));
      end.at(-1)!.text += " …";
      last.splice(0, last.length, { runs: end, width: 0, bare: 0 });
    }
    cut = shortened.size > 0;
  }

  const { size, lines } = layout;
  let top = MARGIN + Math.max(0, (space - heightOf(layout)) / 2);
  blocks.forEach(({ column }, place) => {
    setLanguage(ctx, column);
    const step = lineHeight(place, size);
    for (const line of lines[place]) {
      const runs = joined(line.flatMap((word) => word.runs));
      const widths = measure(ctx, runs, size);
      setRun(ctx, runs[0].style, size);
      const box = ctx.measureText(runs[0].text);
      const baseline = top + (step + box.fontBoundingBoxAscent - box.fontBoundingBoxDescent) / 2;
      let x = column.rtl ? CARD_WIDTH - MARGIN : MARGIN;
      runs.forEach((run, index) => {
        setRun(ctx, run.style, size);
        ctx.fillStyle = colours.ink;
        ctx.globalAlpha = run.style.opacity;
        if (column.rtl) x -= widths[index];
        ctx.fillText(run.text, x, baseline - (run.style.raised ? size * 0.4 : 0));
        if (!column.rtl) x += widths[index];
      });
      ctx.globalAlpha = 1;
      top += step;
    }
    top += gap(size);
  });
  return cut;
}

/** The direction, and the language where the browser takes one, for a font's forms for it (Marathi's, Urdu's). */
function setLanguage(ctx: CanvasRenderingContext2D, column: CardColumn) {
  ctx.direction = column.rtl ? "rtl" : "ltr";
  if ("lang" in ctx) (ctx as { lang: string }).lang = column.lang;
}
