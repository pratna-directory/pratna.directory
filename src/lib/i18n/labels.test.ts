import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

const labels = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "ui-labels.json"), "utf8"));

test("every UI label has a name in both languages", () => {
  for (const [group, items] of Object.entries<Record<string, { bn: string; en: string }>>(labels)) {
    for (const [name, label] of Object.entries(items)) {
      assert.deepEqual(Object.keys(label).sort(), ["bn", "en"], `${group}.${name}`);
      assert.ok(label.bn.trim() && label.en.trim(), `${group}.${name}`);
    }
  }
});
