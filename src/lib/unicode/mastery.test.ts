import assert from "node:assert/strict";
import { test } from "node:test";
import { forget, grade, matches, parseStore, progress, shuffled, UNLEARNED, type MasteryStore } from "./mastery.ts";

test("grading moves a card along", () => {
  const again = grade({ ...UNLEARNED, status: "review", reps: 3 }, "again", 5);
  assert.deepEqual(again, { status: "learning", reps: 0, starred: false, last: 5 });
  assert.equal(grade(UNLEARNED, "hard", 1).reps, 1);
  assert.equal(grade({ ...UNLEARNED, status: "learning", reps: 2 }, "hard", 1).reps, 2);
  assert.equal(grade(UNLEARNED, "good", 1).status, "review");
  assert.equal(grade(UNLEARNED, "easy", 1).status, "mastered");
  assert.equal(grade(UNLEARNED, "easy", 1).reps, 2);
});

test("good on a card reviewed often enough marks it known, and never demotes a known one", () => {
  assert.equal(grade({ ...UNLEARNED, status: "review", reps: 2 }, "good", 1).status, "review");
  assert.equal(grade({ ...UNLEARNED, status: "review", reps: 3 }, "good", 1).status, "mastered");
  assert.equal(grade({ ...UNLEARNED, status: "mastered", reps: 2 }, "good", 1).status, "mastered");
});

test("grading keeps the star", () => {
  assert.equal(grade({ ...UNLEARNED, starred: true }, "again", 1).starred, true);
});

test("matches and progress", () => {
  const store: MasteryStore = {
    1: { status: "learning", reps: 0, starred: true, last: 1 },
    2: { status: "mastered", reps: 4, starred: false, last: 1 },
  };
  assert.equal(matches(store[1], "learning"), true);
  assert.equal(matches(store[1], "starred"), true);
  assert.equal(matches(UNLEARNED, "unlearned"), true);
  assert.equal(matches(store[2], "review"), false);
  assert.deepEqual(progress([1, 2, 3, 4], store), { total: 4, learned: 2, mastered: 1, starred: 1, percent: 50 });
  assert.equal(progress([], store).percent, 0);
});

test("forget clears progress but keeps stars", () => {
  const store: MasteryStore = {
    1: { status: "learning", reps: 0, starred: true, last: 1 },
    2: { status: "mastered", reps: 4, starred: false, last: 1 },
    3: { status: "review", reps: 1, starred: false, last: 1 },
  };
  const next = forget(store, [1, 2]);
  assert.deepEqual(next[1], { ...UNLEARNED, starred: true });
  assert.equal(next[2], undefined);
  assert.equal(next[3].status, "review");
  assert.equal(store[2].status, "mastered");
});

test("parseStore keeps only sensible entries", () => {
  assert.deepEqual(parseStore(null), {});
  assert.deepEqual(parseStore("not json"), {});
  const store = parseStore(JSON.stringify({ 19968: { status: "review", reps: 2, starred: true, last: 9 }, x: { status: "review" }, 20: { status: "odd" } }));
  assert.deepEqual(store["19968"], { status: "review", reps: 2, starred: true, last: 9 });
  assert.equal(store.x, undefined);
  assert.equal(store["20"].status, "unlearned");
});

test("shuffled keeps every item and leaves the original alone", () => {
  const items = [1, 2, 3, 4, 5];
  let seed = 1;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const result = shuffled(items, random);
  assert.deepEqual([...result].sort(), items);
  assert.deepEqual(items, [1, 2, 3, 4, 5]);
});
