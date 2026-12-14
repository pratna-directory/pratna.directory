import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { checkLanguages, checkTerms } from "./validate.ts";

const read = (file: string) => JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", file), "utf8"));

test("the language table is complete", () => {
  assert.deepEqual(checkLanguages(read("languages.json")), []);
});

test("every term has a Bengali name, and appears once", () => {
  assert.deepEqual(checkTerms(read("terms.json")), []);
});

test("a broken language or term is caught", () => {
  assert.equal(checkLanguages({ "Not A Code": { en: "x", bn: "", family: [] } }).length, 3);
  assert.equal(checkTerms({ periods: { Modern: "" }, language_stages: { Modern: "আধুনিক" } }).length, 2);
});
