import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fill, say, UL, type Label } from "./labels.ts";

const groups = Object.entries(UL) as Array<[string, Record<string, Label>]>;

test("every Unicode label has both languages, and every description too", () => {
  for (const [group, items] of groups) {
    for (const [key, label] of Object.entries(items)) {
      assert.ok(label.bn?.trim() && label.en?.trim(), `${group}.${key}`);
      if (label.about) assert.ok(label.about.bn.trim() && label.about.en.trim(), `${group}.${key}.about`);
    }
  }
});

test("both languages of a label use the same placeholders", () => {
  const names = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
  for (const [group, items] of groups) {
    for (const [key, label] of Object.entries(items)) assert.deepEqual(names(label.bn), names(label.en), `${group}.${key}`);
  }
});

test("fill and say put values into the placeholders, leaving unknown ones", () => {
  assert.deepEqual(fill(UL.learner.residual, { n: 4 }), { bn: "+ 4 স্ট্রোক", en: "+ 4 strokes" });
  assert.equal(say(UL.study.progress, "en", { learned: 1, total: 4, percent: 25 }), "1 of 4 started (25%)");
  assert.equal(say({ bn: "{a} {b}", en: "{a} {b}" }, "en", { a: 1 }), "1 {b}");
});

test("every label the code names exists", () => {
  // Each UL.group.key in the Unicode code has to be in the file, or the page would show nothing there.
  const folders = ["src/components/unicode", "src/lib/unicode", "src/app/unicode", "src/app/guide"];
  const files = folders.flatMap((folder) =>
    fs.readdirSync(folder).filter((file) => /\.tsx?$/.test(file) && !file.endsWith(".test.ts")).map((file) => path.join(folder, file))
  );
  for (const file of files) {
    for (const [, group, key] of fs.readFileSync(file, "utf8").matchAll(/\bUL\.(\w+)\.(\w+)/g)) {
      assert.ok((UL as Record<string, Record<string, unknown>>)[group]?.[key], `${file}: UL.${group}.${key}`);
    }
  }
});
