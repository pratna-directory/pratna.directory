import assert from "node:assert/strict";
import { test } from "node:test";
import { hijriDate } from "./hijri.ts";

test("Umm al-Qura's date, with no days behind", () => {
  // 1 Ramadan 1447 in Saudi Arabia was 18 February 2026; 1 Muharram 1448, 16 June 2026.
  assert.deepEqual(hijriDate(2026, 2, 18, 0), { year: 1447, month: 8, date: 1 });
  assert.deepEqual(hijriDate(2026, 6, 16, 0), { year: 1448, month: 0, date: 1 });
});

test("Bangladesh's date runs a day behind by default", () => {
  assert.deepEqual(hijriDate(2026, 2, 19), { year: 1447, month: 8, date: 1 });
  assert.deepEqual(hijriDate(2026, 12, 5), { year: 1448, month: 5, date: 24 });
});
