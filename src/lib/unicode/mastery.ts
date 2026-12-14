/**
 * How well someone knows each character they've studied, kept in their own browser. Grading a card moves it
 * along: again and hard keep it in learning, good puts it up for review, and easy, or good on a card already
 * reviewed three times, marks it known.
 */

export type MasteryStatus = "unlearned" | "learning" | "review" | "mastered";
export type Grade = "again" | "hard" | "good" | "easy";
export type MasteryFilter = "all" | MasteryStatus | "starred";

export interface Mastery {
  status: MasteryStatus;
  /** Successful reviews in a row. */
  reps: number;
  starred: boolean;
  /** When it was last graded, in milliseconds since 1970. */
  last: number;
}

export type MasteryStore = Record<string, Mastery>;

export const STORAGE_KEY = "pratnakosha-cjk-mastery";

export const UNLEARNED: Mastery = { status: "unlearned", reps: 0, starred: false, last: 0 };

export const masteryOf = (store: MasteryStore, cp: number): Mastery => store[cp] ?? UNLEARNED;

export function grade(current: Mastery, given: Grade, now: number): Mastery {
  switch (given) {
    case "again":
      return { ...current, status: "learning", reps: 0, last: now };
    case "hard":
      return { ...current, status: "learning", reps: Math.max(1, current.reps), last: now };
    case "good": {
      const reps = current.reps + 1;
      const status = current.status === "mastered" || (current.status === "review" && reps > 3) ? "mastered" : "review";
      return { ...current, status, reps, last: now };
    }
    case "easy":
      return { ...current, status: "mastered", reps: current.reps + 2, last: now };
  }
}

export function matches(mastery: Mastery, filter: MasteryFilter): boolean {
  if (filter === "all") return true;
  if (filter === "starred") return mastery.starred;
  return mastery.status === filter;
}

export function progress(cps: number[], store: MasteryStore) {
  let learned = 0;
  let mastered = 0;
  let starred = 0;
  for (const cp of cps) {
    const each = masteryOf(store, cp);
    if (each.status !== "unlearned") learned += 1;
    if (each.status === "mastered") mastered += 1;
    if (each.starred) starred += 1;
  }
  return { total: cps.length, learned, mastered, starred, percent: cps.length ? Math.round((learned / cps.length) * 100) : 0 };
}

/** The store without these characters' progress: starting a list over. Stars stay. */
export function forget(store: MasteryStore, cps: number[]): MasteryStore {
  const next = { ...store };
  for (const cp of cps) {
    const each = next[cp];
    if (!each) continue;
    if (each.starred) next[cp] = { ...UNLEARNED, starred: true };
    else delete next[cp];
  }
  return next;
}

/** A store read back from storage, keeping only entries that make sense. */
export function parseStore(text: string | null): MasteryStore {
  if (!text) return {};
  try {
    const raw = JSON.parse(text) as Record<string, Partial<Mastery>>;
    const store: MasteryStore = {};
    const statuses: MasteryStatus[] = ["unlearned", "learning", "review", "mastered"];
    for (const [cp, value] of Object.entries(raw ?? {})) {
      if (!/^\d+$/.test(cp) || !value || typeof value !== "object") continue;
      store[cp] = {
        status: statuses.includes(value.status as MasteryStatus) ? (value.status as MasteryStatus) : "unlearned",
        reps: Number.isFinite(value.reps) ? Number(value.reps) : 0,
        starred: Boolean(value.starred),
        last: Number.isFinite(value.last) ? Number(value.last) : 0,
      };
    }
    return store;
  } catch {
    return {};
  }
}

/** Shuffles a copy, with a random source that tests can fix. */
export function shuffled<T>(items: T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let each = copy.length - 1; each > 0; each -= 1) {
    const other = Math.floor(random() * (each + 1));
    [copy[each], copy[other]] = [copy[other], copy[each]];
  }
  return copy;
}
