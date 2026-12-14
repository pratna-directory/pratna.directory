import assert from "node:assert/strict";
import { test } from "node:test";
import { hebrewDate } from "./hebrew.ts";

const short = (year: number, month: number, date: number) => {
  const hebrew = hebrewDate(year, month, date);
  return `${hebrew.date} ${hebrew.month.en} ${hebrew.year}`;
};

test("the festivals fall on their Hebrew dates", () => {
  assert.equal(short(2026, 9, 12), "1 Tishrei 5787"); // Rosh Hashanah
  assert.equal(short(2026, 12, 5), "25 Kislev 5787"); // Hanukkah's first day
  assert.equal(short(2027, 4, 22), "15 Nisan 5787"); // Passover
});

test("a leap year has two Adars, and Purim is in the second", () => {
  assert.equal(short(2027, 3, 23), "14 Adar II 5787");
  assert.equal(short(2027, 2, 21), "14 Adar I 5787");
  assert.equal(short(2026, 3, 3), "14 Adar 5786");
});

test("every month has its names in both languages", () => {
  for (let day = 0; day < 400; day += 7) {
    const when = new Date(Date.UTC(2027, 0, 1 + day));
    const hebrew = hebrewDate(when.getUTCFullYear(), when.getUTCMonth() + 1, when.getUTCDate());
    assert.ok(hebrew.month.bn && hebrew.month.en);
  }
});
