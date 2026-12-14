import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { IMMEMORIAL, LIFELINES, LINE_END, LINE_START } from "./lifelines.ts";

const WORKS = fs
  .readdirSync(path.join("content", "shastra"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

// The library (content/shastra) isn't in this repository; without it there is nothing to match.
test("every work in the library has a lifeline, and every lifeline a work", { skip: !WORKS.length && "needs content/shastra" }, () => {
  for (const slug of WORKS) assert.ok(LIFELINES[slug], `${slug} has no lifeline`);
  for (const slug of Object.keys(LIFELINES)) assert.ok(WORKS.includes(slug), `${slug} is no work`);
});

test("each lifeline runs in order, on the line", () => {
  for (const [slug, { tradition, from, to = from, written }] of Object.entries(LIFELINES)) {
    assert.ok(LINE_START <= from && from <= to && to <= LINE_END, `${slug}: composed ${from} to ${to}`);
    if (typeof tradition === "number") assert.ok(LINE_START <= tradition && tradition < from, `${slug}: tradition ${tradition}`);
    else if (tradition !== undefined) assert.equal(tradition, IMMEMORIAL, slug);
    if (written !== undefined) assert.ok(to < written && written <= LINE_END, `${slug}: written ${written}`);
  }
});
