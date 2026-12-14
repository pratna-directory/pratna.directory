import assert from "node:assert/strict";
import { test } from "node:test";
import { bnDigitsToAscii, granularityOf, positionOf, toIso, toSortKey, validateDatePoint } from "./dates.ts";

test("sort keys are decimal years, BCE before CE, days in order", () => {
  assert.equal(toSortKey({ year: 1971, month: 3, day: 25 }), 1971.0325);
  assert.equal(toSortKey({ year: 1971, month: 12, day: 16 }), 1971.1216);
  assert.equal(toSortKey({ year: 606 }), 606);
  assert.equal(toSortKey({ year: -450 }), -450);
  assert.ok(toSortKey({ year: -450 }) < toSortKey({ year: -100 }));
  assert.ok(toSortKey({ year: -1 }) < toSortKey({ year: 1 }));
  const days = [toSortKey({ year: 1952, month: 2, day: 21 }), toSortKey({ year: 1952, month: 2, day: 23 }), toSortKey({ year: 1952, month: 10, day: 1 })];
  assert.deepEqual([...days].sort((a, b) => a - b), days);
});

test("impossible dates are turned away", () => {
  assert.equal(validateDatePoint({ year: 1956, month: 2, day: 29 }), null);
  assert.match(validateDatePoint({ year: 1955, month: 2, day: 29 })!, /day must be 1–28/);
  assert.match(validateDatePoint({ year: 1971, month: 4, day: 31 })!, /day must be 1–30/);
  assert.match(validateDatePoint({ year: 0 })!, /non-zero/);
  assert.match(validateDatePoint({ year: 1971, day: 3 })!, /without month/);
  assert.match(validateDatePoint({ year: -300, month: 1 })!, /BCE/);
  assert.match(validateDatePoint({ year: 1900, month: 13 })!, /1–12/);
});

test("granularity follows precision and uncertainty", () => {
  assert.equal(granularityOf({ year: 1971, month: 3, day: 25 }, false, false), "exact_date");
  assert.equal(granularityOf({ year: 1971, month: 3 }, false, false), "month");
  assert.equal(granularityOf({ year: 1204 }, false, false), "year");
  assert.equal(granularityOf({ year: 750 }, true, false), "approximate");
  assert.equal(granularityOf({ year: -450 }, false, true), "approximate");
});

test("ISO dates are padded, and BCE has none", () => {
  assert.equal(toIso({ year: 606 }), "0606");
  assert.equal(toIso({ year: 1971, month: 3, day: 5 }), "1971-03-05");
  assert.equal(toIso({ year: -450 }), undefined);
});

test("the chart's positions and Bengali digits", () => {
  assert.equal(positionOf({ year: 1971, month: 1, day: 1 }), 1971);
  assert.ok(positionOf({ year: 1971, month: 12, day: 31 }) < 1972);
  assert.equal(bnDigitsToAscii("২১ ফেব্রুয়ারি ১৯৫২"), "21 ফেব্রুয়ারি 1952");
});
