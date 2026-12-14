import assert from "node:assert/strict";
import { test } from "node:test";
import { bangabda } from "./bangabda.ts";

test("the Bengali year starts on 14 April", () => {
  assert.deepEqual(bangabda(2026, 4, 14), { year: 1433, month: 0, date: 1 });
  assert.deepEqual(bangabda(2026, 4, 13), { year: 1432, month: 11, date: 30 });
});

test("Bangladesh's fixed days fall on their Bengali dates", () => {
  // Victory Day is 1 Poush, the Language Movement's day 8 Falgun, Independence Day 12 Chaitra.
  assert.deepEqual(bangabda(2026, 12, 16), { year: 1433, month: 8, date: 1 });
  assert.deepEqual(bangabda(2027, 2, 21), { year: 1433, month: 10, date: 8 });
  assert.deepEqual(bangabda(2027, 3, 26), { year: 1433, month: 11, date: 12 });
  assert.deepEqual(bangabda(2026, 12, 5), { year: 1433, month: 7, date: 20 });
});

test("Falgun has 30 days in a leap year", () => {
  assert.deepEqual(bangabda(2028, 3, 14), { year: 1434, month: 10, date: 30 });
  assert.deepEqual(bangabda(2027, 3, 14), { year: 1433, month: 10, date: 29 });
  assert.deepEqual(bangabda(2027, 3, 15), { year: 1433, month: 11, date: 1 });
});
