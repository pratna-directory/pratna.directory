import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { FONT_MODES, fontFor, fontMode } from "./fontModes.ts";

test("fontMode falls back to the site's fonts for anything unknown", () => {
  assert.equal(fontMode(null).id, "site");
  assert.equal(fontMode("nope").id, "site");
  assert.equal(fontMode("unifont-jp").id, "unifont-jp");
});

test("fontFor keeps the site's fonts by default, and outside CJK in a CJK mode", () => {
  assert.equal(fontFor(fontMode("site"), "Beng"), null);
  assert.equal(fontFor(fontMode("noto-tc"), "Beng"), null);
  assert.equal(fontFor(fontMode("noto-tc"), undefined), null);
  assert.equal(fontFor(fontMode("noto-tc"), "Hani")?.id, "noto-tc");
  assert.equal(fontFor(fontMode("noto-jp"), "Hira")?.id, "noto-jp");
  assert.equal(fontFor(fontMode("unifont"), "Beng")?.id, "unifont");
  assert.equal(fontFor(fontMode("last-resort"), undefined)?.id, "last-resort");
});

test("every mode has a unique id and both names", () => {
  assert.equal(new Set(FONT_MODES.map((mode) => mode.id)).size, FONT_MODES.length);
  for (const mode of FONT_MODES) assert.ok(mode.bn && mode.en, mode.id);
});

test("every self-hosted family is declared in fonts.css, with its files present", () => {
  const css = fs.readFileSync(path.join(process.cwd(), "public", "fonts", "unicode", "fonts.css"), "utf8");
  for (const mode of FONT_MODES.filter((each) => each.stylesheet?.startsWith("/fonts/unicode/"))) {
    assert.ok(css.includes(`font-family: ${mode.family};`), mode.id);
  }
  for (const [, file] of css.matchAll(/url\("\/fonts\/unicode\/([^"]+)"\)/g)) {
    assert.ok(fs.existsSync(path.join(process.cwd(), "public", "fonts", "unicode", file)), file);
  }
});
