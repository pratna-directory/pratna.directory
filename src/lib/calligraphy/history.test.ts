import assert from "node:assert/strict";
import { test } from "node:test";
import { reduceHistory, type History, type HistoryAction } from "./history.ts";

interface Item {
  id: number;
  x: number;
  y: number;
  size: number;
}

const start: History<Item> = { layers: [], past: [], future: [], key: "", at: 0 };
const add = (id: number): HistoryAction<Item> => ({ type: "commit", change: (layers) => [...layers, { id, x: 0, y: 0, size: 10 }], key: "", now: 0 });
const resize = (id: number, size: number, now: number): HistoryAction<Item> => ({ type: "commit", change: (layers) => layers.map((l) => (l.id === id ? { ...l, size } : l)), key: `size${id}`, now });
const run = (actions: HistoryAction<Item>[]) => actions.reduce(reduceHistory<Item>, start);

test("each edit is a step back, and a step forward again", () => {
  let state = run([add(1), add(2), add(3)]);
  assert.equal(state.layers.length, 3);
  assert.equal(state.past.length, 3);
  state = reduceHistory(state, { type: "undo" });
  assert.equal(state.layers.length, 2);
  assert.equal(state.future.length, 1);
  state = reduceHistory(reduceHistory(state, { type: "undo" }), { type: "undo" });
  assert.equal(state.layers.length, 0);
  assert.equal(reduceHistory(state, { type: "undo" }), state, "nothing before the start");
  state = reduceHistory(state, { type: "redo" });
  assert.deepEqual(state.layers.map((l) => l.id), [1]);
  state = reduceHistory(reduceHistory(state, { type: "redo" }), { type: "redo" });
  assert.equal(state.layers.length, 3);
  assert.equal(reduceHistory(state, { type: "redo" }), state, "nothing after the end");
});

test("a new edit forgets what was undone", () => {
  const state = reduceHistory(run([add(1), add(2)]), { type: "undo" });
  assert.equal(state.future.length, 1);
  assert.equal(reduceHistory(state, add(3)).future.length, 0);
});

test("a run of slider edits is one step, but a pause or another slider starts a new one", () => {
  let state = run([add(1), resize(1, 20, 1000), resize(1, 30, 1200), resize(1, 40, 1400)]);
  assert.equal(state.past.length, 2, "the add, and the whole slide");
  state = reduceHistory(state, { type: "undo" });
  assert.equal(state.layers[0].size, 10, "back to before the slide");
  state = run([add(1), resize(1, 20, 1000), resize(1, 30, 2000)]);
  assert.equal(state.past.length, 3, "a pause makes a new step");
  state = run([add(1), add(2), resize(1, 20, 1000), resize(2, 20, 1100)]);
  assert.equal(state.past.length, 4, "another layer's slider is another step");
});

test("a step that changes nothing is not a step", () => {
  const state = run([add(1)]);
  assert.equal(reduceHistory(state, { type: "commit", change: (layers) => layers, key: "", now: 5 }), state);
});

test("a drag is one step however far it goes, and none if it didn't move", () => {
  const base = run([add(1)]);
  let state = base;
  for (let i = 1; i <= 20; i++) state = reduceHistory(state, { type: "drag", id: 1, x: i * 5, y: i });
  state = reduceHistory(state, { type: "endDrag", before: base.layers });
  assert.equal(state.past.length, 2);
  assert.deepEqual([state.layers[0].x, state.layers[0].y], [100, 20]);
  assert.equal(reduceHistory(state, { type: "undo" }).layers[0].x, 0, "one undo puts it back");
  const still = reduceHistory(base, { type: "endDrag", before: base.layers });
  assert.equal(still, base);
});

test("running a step twice leaves the same history as running it once", () => {
  // React does this in development; a step that wasn't pure would show as two steps.
  const once = (state: History<Item>, action: HistoryAction<Item>) => reduceHistory(state, action);
  const twice = (state: History<Item>, action: HistoryAction<Item>) => {
    reduceHistory(state, action);
    return reduceHistory(state, action);
  };
  const actions: HistoryAction<Item>[] = [add(1), add(2), resize(1, 20, 100), { type: "undo" }, { type: "undo" }, { type: "redo" }];
  assert.deepEqual(actions.reduce(twice, start), actions.reduce(once, start));
});

test("only the last hundred steps are kept", () => {
  let state = start;
  for (let i = 0; i < 150; i++) state = reduceHistory(state, add(i));
  assert.equal(state.past.length, 100);
  assert.equal(state.layers.length, 150);
});
