import assert from "node:assert/strict";
import { test } from "node:test";
import { pickFresh, pickRoundRemembered } from "./fresh.ts";

test("a fresh pick is never the last one, and covers all the others", () => {
  const choices = ["a", "b", "c", "d"];
  const seen = new Set<string>();
  for (let step = 0; step < 3; step += 1) seen.add(pickFresh(choices, "d", () => step / 3));
  assert.deepEqual([...seen].sort(), ["a", "b", "c"]);
});

test("with one choice, or nothing remembered, any choice will do", () => {
  assert.equal(pickFresh(["a"], "a"), "a");
  assert.equal(pickFresh(["a", "b"], null, () => 0.99), "b");
});

test("a round shows every choice once before any comes again, and never opens with the last", () => {
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  };
  const choices = ["hattima", "duck", "slip"] as const;
  const picks = Array.from({ length: 9 }, (_, step) => pickRoundRemembered("round", choices, () => (step * 0.37) % 1));
  for (let round = 0; round < 3; round++) assert.deepEqual([...picks.slice(round * 3, round * 3 + 3)].sort(), [...choices].sort());
  assert.notEqual(picks[3], picks[2]);
  assert.notEqual(picks[6], picks[5]);
  // The old key's single pick, which isn't JSON, starts a round.
  store.set("old", "duck");
  assert.ok(choices.includes(pickRoundRemembered("old", choices)));
  delete (globalThis as { localStorage?: unknown }).localStorage;
});
