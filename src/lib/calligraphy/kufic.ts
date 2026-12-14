/**
 * Square (banna'i) Kufic on a grid: the letters are built of strokes one cell thick, laid out on squares. This is the
 * grid's model and its drawing: the cells, the tools that change them, the checks of the basic rules, and the SVG,
 * whose strokes are traced round as one outline so corners can be rounded and borders drawn.
 *
 * A cell is EMPTY, FILLED (a stroke) or DOT (a small mark, the diacritical dots).
 */

export const EMPTY = 0;
export const FILLED = 1;
export const DOT = 2;
export type Cell = 0 | 1 | 2;

export interface Grid {
  w: number;
  h: number;
  /** Row by row. */
  cells: Cell[];
}

export interface Point {
  x: number;
  y: number;
}

export const MAX_SIDE = 80;

export function blank(w: number, h: number): Grid {
  return { w, h, cells: new Array<Cell>(w * h).fill(EMPTY) };
}

export const inside = (grid: Grid, x: number, y: number) => x >= 0 && y >= 0 && x < grid.w && y < grid.h;
export const at = (grid: Grid, x: number, y: number): Cell => (inside(grid, x, y) ? grid.cells[y * grid.w + x] : EMPTY);
const filled = (grid: Grid, x: number, y: number) => at(grid, x, y) === FILLED;

/** A copy of the grid with one cell set; out-of-range cells are ignored. */
export function setCell(grid: Grid, x: number, y: number, value: Cell): Grid {
  if (!inside(grid, x, y) || grid.cells[y * grid.w + x] === value) return grid;
  const cells = grid.cells.slice();
  cells[y * grid.w + x] = value;
  return { ...grid, cells };
}

/** The cells on the line between two cells, both ends included (Bresenham). */
export function lineCells(from: Point, to: Point): Point[] {
  const out: Point[] = [];
  let { x, y } = from;
  const dx = Math.abs(to.x - x);
  const dy = Math.abs(to.y - y);
  const sx = x < to.x ? 1 : -1;
  const sy = y < to.y ? 1 : -1;
  let error = dx - dy;
  for (;;) {
    out.push({ x, y });
    if (x === to.x && y === to.y) return out;
    const twice = 2 * error;
    if (twice > -dy) {
      error -= dy;
      x += sx;
    }
    if (twice < dx) {
      error += dx;
      y += sy;
    }
  }
}

export interface Mirror {
  horizontal: boolean;
  vertical: boolean;
}

/** A cell and its mirror images, without repeats. */
export function mirrored(grid: Grid, x: number, y: number, mirror: Mirror): Point[] {
  const points: Point[] = [{ x, y }];
  if (mirror.horizontal) points.push({ x: grid.w - 1 - x, y });
  if (mirror.vertical) points.push({ x, y: grid.h - 1 - y });
  if (mirror.horizontal && mirror.vertical) points.push({ x: grid.w - 1 - x, y: grid.h - 1 - y });
  return points.filter((point, index) => points.findIndex((other) => other.x === point.x && other.y === point.y) === index);
}

/** Sets a run of cells, and their mirror images. */
export function paint(grid: Grid, cells: Point[], value: Cell, mirror: Mirror = { horizontal: false, vertical: false }): Grid {
  const next = grid.cells.slice();
  for (const cell of cells) {
    for (const point of mirrored(grid, cell.x, cell.y, mirror)) {
      if (inside(grid, point.x, point.y)) next[point.y * grid.w + point.x] = value;
    }
  }
  return next.every((value, index) => value === grid.cells[index]) ? grid : { ...grid, cells: next };
}

/** A straight run from where a stroke began, along whichever axis the pointer has gone further on (Shift). */
export function lockedEnd(from: Point, to: Point): Point {
  return Math.abs(to.x - from.x) >= Math.abs(to.y - from.y) ? { x: to.x, y: from.y } : { x: from.x, y: to.y };
}

export function rotate90(grid: Grid): Grid {
  const out = blank(grid.h, grid.w);
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) out.cells[x * out.w + (grid.h - 1 - y)] = at(grid, x, y);
  return out;
}

export function flip(grid: Grid, axis: "x" | "y"): Grid {
  const out = blank(grid.w, grid.h);
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) out.cells[y * grid.w + x] = axis === "x" ? at(grid, grid.w - 1 - x, y) : at(grid, x, grid.h - 1 - y);
  return out;
}

/** The grid at a new size, keeping what fits from the top left. */
export function resize(grid: Grid, w: number, h: number): Grid {
  w = Math.min(MAX_SIDE, Math.max(1, Math.round(w)));
  h = Math.min(MAX_SIDE, Math.max(1, Math.round(h)));
  const out = blank(w, h);
  for (let y = 0; y < Math.min(h, grid.h); y++) for (let x = 0; x < Math.min(w, grid.w); x++) out.cells[y * w + x] = at(grid, x, y);
  return out;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The smallest box holding every mark, or null for an empty grid. */
export function bounds(grid: Grid): Box | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < grid.h; y++) {
    for (let x = 0; x < grid.w; x++) {
      if (at(grid, x, y) === EMPTY) continue;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** The grid cut to its marks, with a margin of empty cells all round. */
export function trim(grid: Grid, margin = 1): Grid {
  const box = bounds(grid);
  if (!box) return grid;
  // The margin gives way before any of the work is cut off, where the work already fills the grid's largest size.
  const mx = Math.max(0, Math.min(margin, Math.floor((MAX_SIDE - box.w) / 2)));
  const my = Math.max(0, Math.min(margin, Math.floor((MAX_SIDE - box.h) / 2)));
  const out = blank(box.w + 2 * mx, box.h + 2 * my);
  for (let y = 0; y < box.h; y++) for (let x = 0; x < box.w; x++) out.cells[(y + my) * out.w + x + mx] = at(grid, box.x + x, box.y + y);
  return out;
}

/** What is inside a box moved by (dx, dy); what leaves the grid is lost, and what it leaves behind is emptied. */
export function moveRegion(grid: Grid, box: Box, dx: number, dy: number): Grid {
  const out = { ...grid, cells: grid.cells.slice() };
  const lifted: Array<[number, number, Cell]> = [];
  for (let y = box.y; y < box.y + box.h; y++) {
    for (let x = box.x; x < box.x + box.w; x++) {
      if (!inside(grid, x, y)) continue;
      lifted.push([x, y, at(grid, x, y)]);
      out.cells[y * grid.w + x] = EMPTY;
    }
  }
  for (const [x, y, value] of lifted) if (inside(grid, x + dx, y + dy) && value !== EMPTY) out.cells[(y + dy) * grid.w + x + dx] = value;
  return out;
}

export function clearRegion(grid: Grid, box: Box): Grid {
  const out = { ...grid, cells: grid.cells.slice() };
  for (let y = box.y; y < box.y + box.h; y++) for (let x = box.x; x < box.x + box.w; x++) if (inside(grid, x, y)) out.cells[y * grid.w + x] = EMPTY;
  return out;
}

// ---- Checks and numbers ----

export interface Check {
  id: "thick" | "diagonal" | "single" | "margin";
  /** The cells that break the rule. */
  cells: Point[];
}

/**
 * The rules that can be seen from the cells alone: strokes one cell thick (no 2×2 blocks), strokes that meet along an
 * edge (not only at a corner), no stray single cells, and an empty margin round the work.
 */
export function checks(grid: Grid): Check[] {
  const thick = new Set<number>();
  const diagonal = new Set<number>();
  const single = new Set<number>();
  const margin = new Set<number>();
  const key = (x: number, y: number) => y * grid.w + x;
  for (let y = 0; y < grid.h; y++) {
    for (let x = 0; x < grid.w; x++) {
      if (!filled(grid, x, y)) continue;
      if (filled(grid, x + 1, y) && filled(grid, x, y + 1) && filled(grid, x + 1, y + 1)) for (const [px, py] of [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]]) thick.add(key(px, py));
      for (const dx of [-1, 1]) {
        if (filled(grid, x + dx, y + 1) && !filled(grid, x + dx, y) && !filled(grid, x, y + 1)) {
          diagonal.add(key(x, y));
          diagonal.add(key(x + dx, y + 1));
        }
      }
      if (!filled(grid, x - 1, y) && !filled(grid, x + 1, y) && !filled(grid, x, y - 1) && !filled(grid, x, y + 1)) single.add(key(x, y));
      if (x === 0 || y === 0 || x === grid.w - 1 || y === grid.h - 1) margin.add(key(x, y));
    }
  }
  const points = (set: Set<number>): Point[] => [...set].map((index) => ({ x: index % grid.w, y: Math.floor(index / grid.w) }));
  return [
    { id: "thick", cells: points(thick) },
    { id: "diagonal", cells: points(diagonal) },
    { id: "single", cells: points(single) },
    { id: "margin", cells: points(margin) },
  ];
}

export interface Stats {
  w: number;
  h: number;
  filled: number;
  dots: number;
  /** Strokes: pieces of filled cells joined along edges. */
  strokes: number;
  /** The share of the grid's cells that are filled, 0–1. */
  coverage: number;
  box: Box | null;
}

export function stats(grid: Grid): Stats {
  let count = 0;
  let dots = 0;
  const seen = new Uint8Array(grid.w * grid.h);
  let strokes = 0;
  for (let y = 0; y < grid.h; y++) {
    for (let x = 0; x < grid.w; x++) {
      const cell = at(grid, x, y);
      if (cell === DOT) dots++;
      if (cell !== FILLED) continue;
      count++;
      if (seen[y * grid.w + x]) continue;
      strokes++;
      const stack = [[x, y]];
      seen[y * grid.w + x] = 1;
      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
          if (filled(grid, nx, ny) && !seen[ny * grid.w + nx]) {
            seen[ny * grid.w + nx] = 1;
            stack.push([nx, ny]);
          }
        }
      }
    }
  }
  return { w: grid.w, h: grid.h, filled: count, dots, strokes, coverage: count / (grid.w * grid.h), box: bounds(grid) };
}

// ---- Saving and sharing ----

/** The grid as short text: its size, then its cells run-length coded (a = empty, b = filled, c = dot). */
export function encode(grid: Grid): string {
  let out = `${grid.w}x${grid.h}.`;
  let run = 0;
  let last: Cell = grid.cells[0];
  for (const cell of grid.cells) {
    if (cell === last) run++;
    else {
      out += (run > 1 ? run : "") + "abc"[last];
      last = cell;
      run = 1;
    }
  }
  return out + (run > 1 ? run : "") + "abc"[last];
}

/** The grid from `encode`'s text, or null if it isn't one (a link may come from anywhere, so it is read strictly and never allowed to run on). */
export function decode(text: string): Grid | null {
  const head = /^(\d{1,3})x(\d{1,3})\.((?:\d{0,6}[abc])+)$/.exec(text);
  if (!head) return null;
  const w = Number(head[1]);
  const h = Number(head[2]);
  if (w < 1 || h < 1 || w > MAX_SIDE || h > MAX_SIDE) return null;
  const cells: Cell[] = [];
  for (const [, count, letter] of head[3].matchAll(/(\d*)([abc])/g)) {
    const value = "abc".indexOf(letter) as Cell;
    const n = count ? Number(count) : 1;
    if (n < 1 || cells.length + n > w * h) return null;
    for (let i = 0; i < n; i++) cells.push(value);
  }
  return cells.length === w * h ? { w, h, cells } : null;
}

// ---- Drawing ----

export interface KuficStyle {
  fill: string;
  /** "none" leaves the strokes unfilled. */
  border: string;
  /** Border width in cells. */
  borderWidth: number;
  /** Rounding of the outer corners, 0–0.5 of a cell. */
  corner: number;
  /** Whether inner (concave) corners are rounded too. */
  roundInner: boolean;
  /** Draw each cell apart, shrunk by this much (0–0.4 of a cell), for a woven or tiled look; 0 draws the strokes whole. */
  gap: number;
  /** How far the strokes are pared down from each side, in cells (0–0.4): thinner strokes on the same grid. */
  narrow: number;
  dotColor: string;
  /** A dot's size as a share of a cell, and its turn in degrees. */
  dotSize: number;
  dotRotation: number;
  /** A band round the strokes, in cells, its colour and its opacity (0–1). */
  extend: number;
  extendColor: string;
  extendOpacity: number;
  shadowColor: string;
  /** The shadow's offset in cells and its blur. */
  shadowX: number;
  shadowY: number;
  shadowBlur: number;
}

export const DEFAULT_STYLE: KuficStyle = {
  fill: "#1f1a17",
  border: "none",
  borderWidth: 0,
  corner: 0,
  roundInner: false,
  gap: 0,
  narrow: 0,
  dotColor: "#a3322a",
  dotSize: 0.6,
  dotRotation: 45,
  extend: 0,
  extendColor: "#c9a24a",
  extendOpacity: 0.6,
  shadowColor: "#000000",
  shadowX: 0,
  shadowY: 0,
  shadowBlur: 0,
};

export type PresetId = "default" | "outline" | "carpet" | "maze" | "retro" | "narrow" | "liquid";

/** Looks to start from; each is the default style with a few changes. */
export const PRESETS: Record<PresetId, Partial<KuficStyle>> = {
  default: {},
  outline: { fill: "none", border: "#1f1a17", borderWidth: 0.12 },
  carpet: { gap: 0.1, corner: 0.08, fill: "#7a1f1f" },
  maze: { fill: "none", border: "#1f1a17", borderWidth: 0.1, extend: 0.3, extendColor: "#1f1a17", extendOpacity: 0.18 },
  retro: { fill: "#e9b44c", border: "#1f1a17", borderWidth: 0.1, shadowX: 0.18, shadowY: 0.18, shadowColor: "#1f1a17" },
  narrow: { narrow: 0.22 },
  liquid: { corner: 0.5, roundInner: true },
};

type Direction = 0 | 1 | 2 | 3; // east, south, west, north
const STEP: Array<[number, number]> = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/**
 * The outlines of the filled cells, in cell units: each is a closed run of corner points, going clockwise round a
 * piece of stroke and anticlockwise round a hole in it.
 */
export function outlines(grid: Grid): Point[][] {
  // Every edge between a filled cell and an empty one, going clockwise round the filled cell.
  const edges = new Map<string, Direction[]>();
  const add = (x: number, y: number, direction: Direction) => {
    const key = `${x},${y}`;
    const list = edges.get(key);
    if (list) list.push(direction);
    else edges.set(key, [direction]);
  };
  for (let y = 0; y < grid.h; y++) {
    for (let x = 0; x < grid.w; x++) {
      if (!filled(grid, x, y)) continue;
      if (!filled(grid, x, y - 1)) add(x, y, 0);
      if (!filled(grid, x + 1, y)) add(x + 1, y, 1);
      if (!filled(grid, x, y + 1)) add(x + 1, y + 1, 2);
      if (!filled(grid, x - 1, y)) add(x, y + 1, 3);
    }
  }
  const loops: Point[][] = [];
  for (const [start, directions] of edges) {
    while (directions.length) {
      const [sx, sy] = start.split(",").map(Number);
      const loop: Point[] = [];
      let x = sx;
      let y = sy;
      let direction = directions.pop()!;
      for (;;) {
        loop.push({ x, y });
        x += STEP[direction][0];
        y += STEP[direction][1];
        if (x === sx && y === sy) break;
        const next = edges.get(`${x},${y}`)!;
        // Where two strokes touch at a corner, turn right: they stay two pieces.
        const order = [(direction + 1) % 4, direction, (direction + 3) % 4] as Direction[];
        const choice = order.find((candidate) => next.includes(candidate))!;
        next.splice(next.indexOf(choice), 1);
        direction = choice;
      }
      loops.push(loop);
    }
  }
  return loops.map(simplify);
}

/** A loop without the points that lie on a straight run. */
function simplify(loop: Point[]): Point[] {
  return loop.filter((point, index) => {
    const before = loop[(index + loop.length - 1) % loop.length];
    const after = loop[(index + 1) % loop.length];
    return (point.x - before.x) * (after.y - point.y) - (point.y - before.y) * (after.x - point.x) !== 0;
  });
}

const fixed = (value: number) => Number(value.toFixed(2));

/** A short code for some text (FNV-1a), so the same markup always gets the same id and different markup never shares one. */
function hashOf(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

/** A value for an attribute: a colour typed in, or kept in storage, can't break out of the markup. */
const attr = (value: string) => value.replace(/[&"'<>]/g, (c) => `&#${c.charCodeAt(0)};`);

/** A loop as an SVG path, its corners rounded by `radius` (in cells; inner corners only when `inner`). */
function loopPath(loop: Point[], radius: number, inner: boolean, scale: number): string {
  const n = loop.length;
  const dist = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const unit = (a: Point, b: Point): Point => ({ x: Math.sign(b.x - a.x), y: Math.sign(b.y - a.y) });
  const corners = loop.map((point, index) => {
    const before = loop[(index + n - 1) % n];
    const after = loop[(index + 1) % n];
    const into = unit(before, point);
    const out = unit(point, after);
    // Clockwise on screen: a right turn is a corner of the stroke, a left turn a notch into it.
    const convex = into.x * out.y - into.y * out.x > 0;
    const r = convex || inner ? Math.min(radius, dist(before, point) / 2, dist(point, after) / 2) : 0;
    return { point, into, out, convex, r };
  });
  const p = (value: number) => fixed(value * scale);
  let d = "";
  corners.forEach(({ point, into, out, convex, r }, index) => {
    const a = { x: point.x - into.x * r, y: point.y - into.y * r };
    const b = { x: point.x + out.x * r, y: point.y + out.y * r };
    if (index === 0) d += `M${p(b.x)} ${p(b.y)}`;
    else d += `L${p(a.x)} ${p(a.y)}` + (r > 0 ? `A${p(r)} ${p(r)} 0 0 ${convex ? 1 : 0} ${p(b.x)} ${p(b.y)}` : `L${p(b.x)} ${p(b.y)}`);
  });
  const first = corners[0];
  const a = { x: first.point.x - first.into.x * first.r, y: first.point.y - first.into.y * first.r };
  d += `L${p(a.x)} ${p(a.y)}`;
  if (first.r > 0) d += `A${p(first.r)} ${p(first.r)} 0 0 ${first.convex ? 1 : 0} ${p(first.point.x + first.out.x * first.r)} ${p(first.point.y + first.out.y * first.r)}`;
  return d + "Z";
}

export interface RenderOptions {
  /** The cell's side, in SVG units. */
  cell?: number;
  /** Space round the grid, in cells. */
  pad?: number;
  /** Paper colour, or undefined for none. */
  paper?: string;
  /** Cut to the marks (plus the padding) instead of showing the whole grid. */
  crop?: boolean;
}

/** The artwork as an SVG: strokes (as one outline, or cell by cell), dots, and the band and shadow round them. */
export function renderSvg(grid: Grid, style: KuficStyle, options: RenderOptions = {}): { svg: string; width: number; height: number } {
  const { cell = 40, pad = 1, paper, crop = false } = options;
  const box = crop ? bounds(grid) ?? { x: 0, y: 0, w: grid.w, h: grid.h } : { x: 0, y: 0, w: grid.w, h: grid.h };
  const width = (box.w + 2 * pad) * cell;
  const height = (box.h + 2 * pad) * cell;
  const origin = `translate(${fixed((pad - box.x) * cell)} ${fixed((pad - box.y) * cell)})`;
  const loops = outlines(grid);
  const radius = style.corner;
  const shape = loops.map((loop) => loopPath(loop, radius, style.roundInner, cell)).join("");

  let body = "";
  const defs: string[] = [];
  const stroke = style.border !== "none" && style.borderWidth > 0 ? ` stroke="${attr(style.border)}" stroke-width="${fixed(style.borderWidth * cell)}" stroke-linejoin="round"` : "";
  const fillAttr = style.fill === "none" ? "none" : attr(style.fill);

  /** The strokes themselves, as the shape or as separate cells. */
  const strokes = (fill: string, extra = "") => {
    if (style.gap > 0) {
      const inset = style.gap * cell;
      let cells = "";
      for (let y = 0; y < grid.h; y++) {
        for (let x = 0; x < grid.w; x++) {
          if (!filled(grid, x, y)) continue;
          cells += `<rect x="${fixed(x * cell + inset)}" y="${fixed(y * cell + inset)}" width="${fixed(cell - 2 * inset)}" height="${fixed(cell - 2 * inset)}" rx="${fixed(Math.min(radius, 0.5 - style.gap) * cell)}"/>`;
        }
      }
      return `<g fill="${fill}"${extra}>${cells}</g>`;
    }
    return `<path fill="${fill}" fill-rule="evenodd" d="${shape}"${extra}/>`;
  };

  if (style.shadowX !== 0 || style.shadowY !== 0 || style.shadowBlur > 0) {
    // Ids are shared by every SVG on a page, so each is named for what it holds.
    const blur = `kufic-blur-${hashOf(String(fixed(style.shadowBlur * cell)))}`;
    if (style.shadowBlur > 0) defs.push(`<filter id="${blur}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${fixed(style.shadowBlur * cell)}"/></filter>`);
    body += `<g transform="translate(${fixed(style.shadowX * cell)} ${fixed(style.shadowY * cell)})"${style.shadowBlur > 0 ? ` filter="url(#${blur})"` : ""}>${strokes(attr(style.shadowColor))}</g>`;
  }
  if (style.extend > 0) {
    body += `<path d="${shape}" fill="${attr(style.extendColor)}" fill-opacity="${style.extendOpacity}" stroke="${attr(style.extendColor)}" stroke-opacity="${style.extendOpacity}" stroke-width="${fixed(style.extend * 2 * cell)}" stroke-linejoin="round" fill-rule="evenodd"/>`;
  }
  if (style.narrow > 0 && style.gap === 0) {
    // Pared down by painting the paper-coloured margin of the outline out of a mask.
    const mask = `<mask id="NARROW" maskUnits="userSpaceOnUse" x="0" y="0" width="${grid.w * cell}" height="${grid.h * cell}"><path d="${shape}" fill="#fff" fill-rule="evenodd"/><path d="${shape}" fill="none" stroke="#000" stroke-width="${fixed(style.narrow * 2 * cell)}" stroke-linejoin="round"/></mask>`;
    const narrow = `kufic-narrow-${hashOf(mask)}`;
    defs.push(mask.replace("NARROW", narrow));
    body += `<g mask="url(#${narrow})"><rect width="${grid.w * cell}" height="${grid.h * cell}" fill="${fillAttr === "none" ? attr(style.border) : fillAttr}"/></g>`;
  } else {
    body += strokes(fillAttr, stroke);
  }
  // Dots.
  const side = style.dotSize * cell;
  let dots = "";
  for (let y = 0; y < grid.h; y++) {
    for (let x = 0; x < grid.w; x++) {
      if (at(grid, x, y) !== DOT) continue;
      const cx = (x + 0.5) * cell;
      const cy = (y + 0.5) * cell;
      dots += `<rect x="${fixed(cx - side / 2)}" y="${fixed(cy - side / 2)}" width="${fixed(side)}" height="${fixed(side)}" transform="rotate(${style.dotRotation} ${fixed(cx)} ${fixed(cy)})"/>`;
    }
  }
  if (dots) body += `<g fill="${attr(style.dotColor)}">${dots}</g>`;

  const rect = paper ? `<rect width="${width}" height="${height}" fill="${attr(paper)}"/>` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${defs.length ? `<defs>${defs.join("")}</defs>` : ""}${rect}<g transform="${origin}">${body}</g></svg>`;
  return { svg, width, height };
}
