import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

const REGISTERS = path.join(process.cwd(), "data", "registers");
const TEMPLATE = path.join(process.cwd(), "data", "templates", "register.template.json");

// The dictionary's entries (data/registers) aren't in this repository; the tests that read them skip without them.
const NO_DATA = !fs.existsSync(REGISTERS) && "needs data/registers";

const template = JSON.parse(fs.readFileSync(TEMPLATE, "utf8"));

/** Every field in a value, written as a path with list items marked, and what it holds. */
function* fields(value: unknown, at = ""): Generator<[string, unknown]> {
  if (Array.isArray(value)) for (const item of value) yield* fields(item, `${at}[]`);
  else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) yield* fields(child, at ? `${at}.${key}` : key);
  } else yield [at.replace(/(\.parts\[\]\[\])+/g, ".parts[][]"), value];
}

test("the template has every field the entries use", { skip: NO_DATA }, () => {
  const inTemplate = new Set([...fields(template)].map(([at]) => at));
  const missing = new Set<string>();
  for (const file of fs.readdirSync(REGISTERS)) {
    const entry = JSON.parse(fs.readFileSync(path.join(REGISTERS, file), "utf8"));
    for (const [at] of fields(entry)) if (!inTemplate.has(at)) missing.add(at);
  }
  assert.deepEqual([...missing], []);
});

test("the template holds no real values", () => {
  const filled = [...fields(template)].filter(([, value]) => typeof value === "string" && value !== "");
  assert.deepEqual(filled, []);
});

test("every entry's slug matches its file name", { skip: NO_DATA }, () => {
  for (const file of fs.readdirSync(REGISTERS)) {
    const entry = JSON.parse(fs.readFileSync(path.join(REGISTERS, file), "utf8"));
    assert.equal(entry.slug, file.replace(/\.json$/, ""), file);
  }
});
