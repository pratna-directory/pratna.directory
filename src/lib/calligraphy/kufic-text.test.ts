import assert from "node:assert/strict";
import { test } from "node:test";
import { DOT, FILLED, MAX_SIDE } from "./kufic.ts";
import { compose, fitsEditor, markFor, parse, stretch, versions } from "./kufic-text.ts";

const positions = (text: string) => parse(text).items.map((item) => item.position);

test("letters are put in the right form", () => {
  assert.deepEqual(positions("محمد"), ["initial", "medial", "medial", "final"]);
  assert.deepEqual(positions("ب"), ["isolated"]);
  // Alef, dal, ra and waw don't join the letter after them.
  assert.deepEqual(positions("بابا"), ["initial", "final", "initial", "final"]);
  assert.deepEqual(positions("دار"), ["isolated", "isolated", "isolated"]);
  assert.deepEqual(positions("كتاب"), ["initial", "medial", "final", "isolated"]);
});

test("lam and alef become one letter", () => {
  const parsed = parse("لا");
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0].group, "lam-alef");
  assert.deepEqual(positions("بلا"), ["initial", "final"]);
});

test("marks are dropped, unknown characters reported, spaces kept", () => {
  assert.equal(parse("مُحَمَّد").items.length, 4);
  assert.deepEqual(parse("م!م x").skipped, ["x"]);
  assert.equal(parse("بب بب").lines[0].filter((item) => item === null).length, 1);
  assert.equal(parse("ب\nب").lines.length, 2);
});

test("every letter has a shape in every position it takes", () => {
  const all = "ابتثجحخدذرزسشصضطظعغفقكلمنهةوىيئؤأإآ";
  for (const ch of all) {
    for (const word of [ch, `ب${ch}`, `${ch}ب`, `ب${ch}ب`]) {
      for (const item of parse(word).items) assert.ok(item.variants.length > 0, `${word} ${item.position}`);
    }
  }
});

test("a word is drawn", () => {
  const grid = compose(parse("محمد"), [], { dots: false });
  assert.ok(grid.cells.filter((cell) => cell === FILLED).length > 20);
  assert.ok(grid.w >= 12 && grid.w <= 40);
  assert.equal(grid.cells.length, grid.w * grid.h);
  // Dots only when asked, and only for letters that have them.
  assert.equal(compose(parse("محمد"), [], { dots: true }).cells.includes(DOT), false);
  assert.ok(compose(parse("بتث"), [], { dots: true }).cells.includes(DOT));
  assert.equal(compose(parse("بتث"), [], { dots: false }).cells.includes(DOT), false);
});

test("joined letters share a baseline stroke without a gap", () => {
  const word = compose(parse("بب"), [], { dots: false });
  const apart = compose(parse("با"), [], { dots: false });
  assert.ok(word.w > 0 && apart.w > 0);
  // Initial + final ba: the bottom row is one unbroken run.
  const rows = Array.from({ length: word.h }, (_, y) => word.cells.slice(y * word.w, (y + 1) * word.w).map((c) => (c === FILLED ? "#" : ".")).join(""));
  assert.ok(rows.some((row) => /#{6,}/.test(row)), rows.join("\n"));
});

test("stretching lengthens the joining stroke", () => {
  const glyph = { rows: ["#.#", "###", "..."].slice(0, 2), base: 1 };
  const longer = stretch({ rows: ["..#", "###"], base: 1 }, "initial", 2)!;
  assert.deepEqual(longer.rows, ["....#", "#####"]);
  assert.equal(stretch(glyph, "isolated", 1), null);
  assert.equal(stretch({ rows: ["##", "##"], base: 1 }, "initial", 1), null);
});

test("many different versions of a word, the same each time", () => {
  const parsed = parse("محمد");
  const list = versions(parsed, 24);
  assert.equal(list.length, 24);
  assert.ok(list[0].every((n) => n === 0));
  assert.deepEqual(versions(parsed, 24), list);
  const drawn = new Set(list.map((choice) => compose(parsed, choice).cells.join("")));
  assert.equal(drawn.size, list.length);
  // A single plain letter has few versions, not an endless loop.
  assert.ok(versions(parse("ا"), 24).length <= 24);
});

import { KUFIC_NAME_GROUPS } from "./kufic-names.ts";
import { dotsFor } from "./kufic-text.ts";

test("every name can be set, with a shape for every letter", () => {
  const seen = new Set<string>();
  for (const group of KUFIC_NAME_GROUPS) {
    for (const name of group.names) {
      assert.ok(name.bn && name.en, name.ar);
      assert.ok(!seen.has(name.ar) || group.id === "words", `repeated ${name.ar}`);
      seen.add(name.ar);
      const parsed = parse(name.ar);
      assert.deepEqual(parsed.skipped, [], name.ar);
      assert.ok(parsed.items.length > 0, name.ar);
      for (const item of parsed.items) assert.ok(item.variants.length > 0, `${name.ar} ${item.text}`);
      const grid = compose(parsed);
      assert.ok(grid.w <= 80 && grid.h <= 80, name.ar);
    }
  }
});

const text = (word: string, withDots = true) => {
  const grid = compose(parse(word), [], { dots: withDots });
  return Array.from({ length: grid.h }, (_, y) => grid.cells.slice(y * grid.w, (y + 1) * grid.w).map((c) => ".#o"[c]).join(""));
};

test("dots are the right count, above or below, and clear of the ink", () => {
  const dotRows = (word: string) => text(word).map((row, y) => ({ y, count: [...row].filter((c) => c === "o").length })).filter((r) => r.count);
  const total = (word: string) => dotRows(word).reduce((sum, r) => sum + r.count, 0);
  const firstInk = (word: string) => text(word).findIndex((row) => row.includes("#"));
  const lastInk = (word: string) => text(word).map((row) => row.includes("#")).lastIndexOf(true);
  // ب one below, ت two above, ث three above, ن one above, ي two below, ق two above, ش three above.
  const counts: Array<[string, number, "above" | "below"]> = [["ب", 1, "below"], ["ت", 2, "above"], ["ث", 3, "above"], ["ن", 1, "above"], ["ي", 2, "below"], ["ق", 2, "above"], ["ش", 3, "above"], ["خ", 1, "above"], ["ز", 1, "above"], ["ض", 1, "above"], ["ظ", 1, "above"], ["غ", 1, "above"], ["ف", 1, "above"], ["ة", 2, "above"]];
  for (const [letter, count, side] of counts) {
    assert.equal(total(letter), count, `${letter} has ${count} dots`);
    const rows = dotRows(letter).map((r) => r.y);
    // ظ keeps its dot beside the tall stem, over the loop, so it only has to clear the ink in its own column.
    if (letter === "ظ") {
      const grid = text(letter);
      const x = grid[rows[0]].indexOf("o");
      const above = grid.findIndex((row) => row[x] === "#");
      assert.ok(rows[0] < above, "ظ dot is over the loop");
    } else if (side === "above") assert.ok(Math.max(...rows) < firstInk(letter), `${letter} dots above`);
    else assert.ok(Math.min(...rows) > lastInk(letter), `${letter} dots below`);
  }
  // Letters with no dots get none, and ئ and گ have none to draw.
  for (const letter of "احسصطعكلمهوىرد") assert.equal(total(letter), 0, letter);
  assert.equal(total("ئ"), 0);
  assert.equal(total("گ"), 0);
});

test("a dot leaves one empty cell before the ink of its letter", () => {
  for (const word of ["ب", "ت", "ث", "ن", "ي", "ق", "ش", "ظ", "ض", "ف", "غ", "خ", "بتث", "كتاب", "نبي", "ثقيف", "محمد"]) {
    const rows = text(word);
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== "o") continue;
        // Straight up and down: the cell beside a dot, in its own column, is never ink.
        for (const [dx, dy] of [[0, 1], [0, -1]]) assert.notEqual(rows[y + dy]?.[x + dx], "#", `${word}: dot at ${x},${y} touches ink`);
      }
    });
  }
});

test("dots sit over the body of a letter, not its joining stub", () => {
  // A stretched initial ba has a long stub; its dot stays over the tooth.
  const plain = parse("بب");
  const stretched = compose(plain, [2, 0], { dots: true });
  const dotCols = (g: ReturnType<typeof compose>) => g.cells.map((c, i) => (c === DOT ? i % g.w : -1)).filter((x) => x >= 0);
  const inkColsBelowDot = (g: ReturnType<typeof compose>) => {
    const out = new Set<number>();
    g.cells.forEach((c, i) => c === FILLED && out.add(i % g.w));
    return out;
  };
  const cols = dotCols(stretched);
  assert.equal(cols.length, 2);
  const ink = inkColsBelowDot(stretched);
  for (const col of cols) assert.ok(ink.has(col), `dot column ${col} is over ink`);
  // The dot of a narrow three-dot letter makes a triangle rather than spreading over its neighbours.
  const glyph = { rows: ["#.#", "###"], base: 1 };
  const cells = dotsFor(glyph, 3, false);
  assert.equal(cells.length, 3);
  assert.deepEqual(cells.map((c) => c.col).sort(), [0, 1, 2]);
  assert.equal(new Set(cells.map((c) => c.row)).size, 2);
  assert.deepEqual(dotsFor(glyph, 0, false), []);
});

test("a standalone hamza is drawn and joins nothing", () => {
  assert.deepEqual(positions("بء"), ["isolated", "isolated"]);
  assert.deepEqual(positions("ءب"), ["isolated", "isolated"]);
  assert.deepEqual(parse("أسماء").skipped, []);
  assert.deepEqual(positions("أسماء"), ["isolated", "initial", "medial", "final", "isolated"].map((p, i) => (i === 3 ? "final" : p)));
  assert.ok(compose(parse("ء")).cells.includes(FILLED));
});

test("jim's dot goes inside its bowl, in every form", () => {
  for (const word of ["ج", "جج", "ججج", "بجب", "لجين"]) {
    const rows = text(word);
    const dots = [] as Array<[number, number]>;
    rows.forEach((row, y) => [...row].forEach((c, x) => c === "o" && dots.push([x, y])));
    const jims = [...word].filter((c) => c === "ج").length;
    assert.ok(dots.length >= jims, `${word} has its dots`);
    const enclosed = dots.filter(([x, y]) => rows.slice(0, y).some((r) => r[x] === "#") && rows.slice(y + 1).some((r) => r[x] === "#"));
    assert.ok(enclosed.length >= jims, `${word}: each jim's dot is enclosed`);
  }
  // Three dots (چ) don't fit a bowl, so they hang below instead.
  const rows = text("چ");
  const dotRows = rows.map((r, y) => (r.includes("o") ? y : -1)).filter((y) => y >= 0);
  const lastInk = rows.map((r) => r.includes("#")).lastIndexOf(true);
  assert.ok(Math.min(...dotRows) > lastInk);
});

test("hamza and madda are drawn as strokes, clear of the letter", () => {
  const filled = (word: string) => text(word).join("").split("").filter((c) => c === "#").length;
  assert.ok(filled("أ") > filled("ا"), "hamza above alef");
  assert.ok(filled("إ") > filled("ا"), "hamza below alef");
  assert.ok(filled("ؤ") > filled("و"), "hamza on waw");
  assert.ok(filled("ئ") > filled("ى"), "hamza on ya");
  assert.ok(filled("آ") > filled("ا"), "madda on alef");
  assert.equal(filled("ا"), filled("ٱ"));
  // Above alef: a mark above the shaft; below: a mark under it; each with an empty row between.
  const above = text("أ", true);
  const firstInk = above.findIndex((r) => r.includes("#"));
  const shaftTop = above.findIndex((r) => /^\.#\.$/.test(r));
  assert.ok(shaftTop > firstInk + 1, "a gap row between the hamza and the shaft");
  const below = text("إ", true);
  const lastInk = below.map((r) => r.includes("#")).lastIndexOf(true);
  const shaftBottom = below.map((r) => /^\.#\.$/.test(r)).lastIndexOf(true);
  assert.ok(lastInk > shaftBottom + 1, "hamza under the shaft with a gap");
  // The marks go away with the dots.
  assert.equal(filled("أ") > 0, true);
  assert.equal(text("أ", false).join("").split("").filter((c) => c === "#").length, filled("ا"));
  // The mark's cells sit over the body of the letter.
  const glyph = { rows: ["..#", "..#", "###"], base: 2 };
  const cells = markFor(glyph, "hamza-above");
  assert.ok(cells.every((c) => c.row < 0 && c.col >= 0), "above, within the glyph's columns");
  assert.ok(Math.max(...cells.map((c) => c.row)) <= -2 + 0, "one empty row clear");
});

test("a long text breaks at its spaces instead of being cut off at the edges", () => {
  const phrase = "بسم الله الرحمن الرحيم";
  const inkOf = (grid: { cells: number[] }) => grid.cells.filter((c) => c === 1).length;
  const whole = compose(parse(phrase), versions(parse(phrase), 1)[0], { dots: false });
  // Every word is still there: as much ink as its words set one by one.
  const words = phrase.split(" ").map((word) => compose(parse(word), versions(parse(word), 1)[0], { dots: false }));
  assert.equal(inkOf(whole), words.reduce((n, grid) => n + inkOf(grid), 0), "nothing lost");
  assert.ok(whole.w <= MAX_SIDE, `wraps within the grid (${whole.w})`);
  assert.ok(whole.h > words[0].h, "it took more than one line");
  // With room, it stays on one line.
  const roomy = compose(parse(phrase), versions(parse(phrase), 1)[0], { dots: false, maxWidth: 400 });
  assert.equal(inkOf(roomy), inkOf(whole));
  assert.ok(roomy.w > whole.w && roomy.h < whole.h);
});

test("wrapping keeps the choices of each letter in reading order", () => {
  const phrase = "بسم الله الرحمن الرحيم";
  const parsed = parse(phrase);
  const choices = versions(parsed, 5)[3];
  const wrapped = compose(parsed, choices, { dots: false });
  const single = compose(parsed, choices, { dots: false, maxWidth: 1000 });
  const inkOf = (grid: { cells: number[] }) => grid.cells.filter((c) => c === 1).length;
  assert.equal(inkOf(wrapped), inkOf(single), "same shapes either way");
});

test("a word wider than the grid is kept whole and reported, never cut", () => {
  const long = "ععععععععععععععععععععععععععععععععععععع";
  const grid = compose(parse(long), [], { dots: false });
  assert.ok(grid.w > MAX_SIDE);
  assert.equal(fitsEditor(grid), false);
  assert.equal(fitsEditor(compose(parse("محمد"))), true);
  const letters = parse(long).items.length;
  const unclipped = compose(parse(long), [], { dots: false, maxWidth: 1000 });
  assert.equal(grid.cells.filter((c) => c === 1).length, unclipped.cells.filter((c) => c === 1).length, `${letters} letters all drawn`);
});

test("blank lines and spaces survive wrapping", () => {
  const grid = compose(parse("محمد\\n\\nعلي"));
  assert.ok(grid.h > 0 && grid.w > 0);
  assert.equal(compose(parse("   محمد   ")).cells.filter((c) => c === 1).length, compose(parse("محمد")).cells.filter((c) => c === 1).length);
});

test("a lam on its own is never drawn as an alef", () => {
  const alef = parse("ا").items[0].variants.map((glyph) => glyph.rows.join("/"));
  for (const word of ["ول", "رسول", "بلال", "جمال", "عادل", "ل"]) {
    const items = parse(word).items;
    const lam = items[items.length - 1];
    assert.equal(lam.position, "isolated", word);
    for (const glyph of lam.variants) {
      assert.ok(!alef.includes(glyph.rows.join("/")), `${word}: a lam shaped like an alef`);
      assert.ok(glyph.rows.some((row) => /#.*#/.test(row)), `${word}: the lam has a foot`);
    }
  }
});
