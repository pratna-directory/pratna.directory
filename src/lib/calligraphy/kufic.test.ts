import assert from "node:assert/strict";
import { test } from "node:test";
import { Resvg } from "@resvg/resvg-js";
import { blank, bounds, checks, clearRegion, DEFAULT_STYLE, decode, DOT, encode, EMPTY, FILLED, flip, lineCells, lockedEnd, moveRegion, outlines, paint, PRESETS, renderSvg, resize, rotate90, setCell, stats, trim, type Grid } from "./kufic.ts";

/** A grid from rows of text: # filled, o dot, anything else empty. */
const from = (...rows: string[]): Grid => ({ w: rows[0].length, h: rows.length, cells: rows.join("").split("").map((c) => (c === "#" ? FILLED : c === "o" ? DOT : EMPTY)) });
const text = (grid: Grid) => Array.from({ length: grid.h }, (_, y) => grid.cells.slice(y * grid.w, (y + 1) * grid.w).map((c) => ".#o"[c]).join(""));

test("lines run from cell to cell", () => {
  assert.deepEqual(lineCells({ x: 0, y: 0 }, { x: 3, y: 0 }).map((p) => p.x), [0, 1, 2, 3]);
  assert.equal(lineCells({ x: 0, y: 0 }, { x: 4, y: 2 }).length, 5);
  assert.deepEqual(lockedEnd({ x: 2, y: 2 }, { x: 7, y: 3 }), { x: 7, y: 2 });
  assert.deepEqual(lockedEnd({ x: 2, y: 2 }, { x: 3, y: 9 }), { x: 2, y: 9 });
});

test("painting, with mirrors", () => {
  const grid = paint(blank(5, 3), [{ x: 0, y: 0 }], FILLED, { horizontal: true, vertical: false });
  assert.deepEqual(text(grid), ["#...#", ".....", "....."]);
  const both = paint(blank(5, 3), [{ x: 0, y: 0 }], FILLED, { horizontal: true, vertical: true });
  assert.deepEqual(text(both), ["#...#", ".....", "#...#"]);
  assert.equal(paint(grid, [{ x: 0, y: 0 }], FILLED), grid);
  assert.equal(setCell(grid, 9, 9, FILLED), grid);
});

test("turning, flipping, resizing, trimming", () => {
  const grid = from("##.", "#..");
  assert.deepEqual(text(rotate90(grid)), ["##", ".#", ".."]);
  assert.deepEqual(text(flip(grid, "x")), [".##", "..#"]);
  assert.deepEqual(text(flip(grid, "y")), ["#..", "##."]);
  assert.deepEqual(text(resize(grid, 2, 3)), ["##", "#.", ".."]);
  assert.deepEqual(bounds(grid), { x: 0, y: 0, w: 2, h: 2 });
  assert.deepEqual(text(trim(from("....", ".##.", "....", "...."))), ["....", ".##.", "...."]);
  assert.equal(bounds(blank(3, 3)), null);
});

test("regions move and clear", () => {
  const grid = from("#..", "...", "...");
  assert.deepEqual(text(moveRegion(grid, { x: 0, y: 0, w: 1, h: 1 }, 2, 1)), ["...", "..#", "..."]);
  assert.deepEqual(text(moveRegion(grid, { x: 0, y: 0, w: 1, h: 1 }, -1, 0)), ["...", "...", "..."]);
  assert.deepEqual(text(clearRegion(grid, { x: 0, y: 0, w: 3, h: 3 })), ["...", "...", "..."]);
});

test("the rules are checked", () => {
  const ok = from(".....", ".###.", ".....", ".....");
  assert.ok(checks(ok).every((check) => check.cells.length === 0));
  const byId = (grid: Grid, id: string) => checks(grid).find((check) => check.id === id)!.cells.length;
  assert.equal(byId(from("....", ".##.", ".##.", "...."), "thick"), 4);
  assert.equal(byId(from("....", ".#..", "..#.", "...."), "diagonal"), 2);
  assert.equal(byId(from(".....", "..#..", "....."), "single"), 1);
  assert.equal(byId(from("#...", "....", "...."), "margin"), 1);
  // A stroke that bends by an edge isn't a diagonal.
  assert.equal(byId(from("....", ".##.", "..#.", "...."), "diagonal"), 0);
});

test("the numbers", () => {
  const s = stats(from("##..o", ".....", "..#.."));
  assert.equal(s.filled, 3);
  assert.equal(s.dots, 1);
  assert.equal(s.strokes, 2);
  assert.deepEqual(s.box, { x: 0, y: 0, w: 5, h: 3 });
});

test("a grid is saved as short text and read back", () => {
  const grid = from("##..o", ".....", "..#..");
  assert.equal(decode(encode(grid))!.cells.join(""), grid.cells.join(""));
  assert.deepEqual(text(decode(encode(grid))!), text(grid));
  assert.match(encode(blank(10, 10)), /^10x10\.100a$/);
  assert.equal(decode("nonsense"), null);
  assert.equal(decode("2x2.a"), null);
});

test("outlines trace each stroke once, and holes the other way", () => {
  assert.equal(outlines(from("###", "#.#", "###")).length, 2);
  const [square] = outlines(from("##", "##"));
  assert.equal(square.length, 4);
  // Strokes meeting at a corner stay two pieces.
  assert.equal(outlines(from("#.", ".#")).length, 2);
  // An L is one outline of six corners.
  assert.equal(outlines(from("#.", "##"))[0].length, 6);
});

test("it draws, and every style renders", () => {
  const grid = from(".......", ".#####.", ".#...#.", ".#.o.#.", ".#####.", ".......");
  for (const [id, preset] of Object.entries(PRESETS)) {
    const { svg, width, height } = renderSvg(grid, { ...DEFAULT_STYLE, ...preset }, { cell: 20, paper: "#fff" });
    assert.ok(width > 0 && height > 0, id);
    const png = new Resvg(svg).render();
    assert.ok(png.width > 0, id);
    // Something other than paper was drawn.
    const pixels = png.pixels;
    let ink = 0;
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i] < 250 || pixels[i + 1] < 250) ink++;
    assert.ok(ink > 50, `${id} draws`);
  }
  const rounded = renderSvg(grid, { ...DEFAULT_STYLE, corner: 0.4, roundInner: true }, { cell: 20 }).svg;
  assert.match(rounded, /A/);
  assert.equal(renderSvg(grid, DEFAULT_STYLE, { cell: 20, crop: true, pad: 1 }).width, 7 * 20);
});

test("a share link is read strictly and can't run away", () => {
  const started = Date.now();
  assert.equal(decode("2x2.99999999999a"), null);
  assert.equal(decode("2x2.999999a"), null);
  assert.equal(decode("80x80.6400a")?.cells.length, 6400, "a full-size empty grid is fine");
  assert.equal(decode("2x2.abXXcc"), null, "junk is not skipped");
  assert.equal(decode("2x2.0a4a"), null, "a zero count");
  assert.equal(decode("2x2.4a "), null, "trailing space");
  assert.equal(decode("2x2.3a"), null, "too few");
  assert.equal(decode("2x2.5a"), null, "too many");
  assert.equal(decode("81x2.162a"), null);
  assert.equal(decode("0x2."), null);
  assert.equal(decode("2x2.4a")?.cells.length, 4);
  assert.ok(Date.now() - started < 200, "no time spent counting to billions");
});

test("trim keeps all the work even when the grid is full to the edge", () => {
  const grid = paint(blank(80, 5), Array.from({ length: 80 }, (_, x) => ({ x, y: 2 })), FILLED);
  const out = trim(grid);
  assert.equal(out.w, 80);
  assert.equal(out.cells.filter((c) => c === FILLED).length, 80, "no cell lost");
  assert.equal(out.h, 3);
  const roomy = trim(paint(blank(30, 30), [{ x: 10, y: 10 }, { x: 12, y: 10 }], FILLED));
  assert.deepEqual([roomy.w, roomy.h], [5, 3], "a margin of one all round");
});

test("two drawings on one page don't share a mask or a filter", () => {
  const narrow = { ...DEFAULT_STYLE, narrow: 0.1, shadowBlur: 0.2, shadowX: 0.1 };
  const id = (svg: string, kind: string) => new RegExp(`id="(${kind}-[a-z0-9]+)"`).exec(svg)?.[1];
  const a = renderSvg(paint(blank(5, 5), [{ x: 1, y: 1 }], FILLED), narrow).svg;
  const b = renderSvg(paint(blank(9, 3), [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }], FILLED), narrow).svg;
  assert.ok(id(a, "kufic-narrow") && id(b, "kufic-narrow"));
  assert.notEqual(id(a, "kufic-narrow"), id(b, "kufic-narrow"));
  // The same drawing twice gives the same id, so there is nothing to disagree about.
  assert.equal(id(a, "kufic-narrow"), id(renderSvg(paint(blank(5, 5), [{ x: 1, y: 1 }], FILLED), narrow).svg, "kufic-narrow"));
  // Every reference points at an id that exists.
  for (const svg of [a, b]) for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(svg.includes(`id="${ref}"`), ref);
});

test("a colour can't break out of the markup", () => {
  const { svg } = renderSvg(paint(blank(3, 3), [{ x: 1, y: 1 }], FILLED), { ...DEFAULT_STYLE, fill: '#000" onload="alert(1)', dotColor: "<script>" }, { paper: 'red"/><script>' });
  assert.ok(!svg.includes("<script"));
  assert.ok(!svg.includes('onload="'));
});
