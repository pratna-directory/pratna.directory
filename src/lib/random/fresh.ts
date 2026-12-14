/**
 * A choice at random that this device didn't make last time, remembered per key, so a reload always changes it.
 */
export function pickFresh<T extends string>(choices: readonly T[], last: string | null, random = Math.random): T {
  const pool = choices.length > 1 ? choices.filter((choice) => choice !== last) : choices;
  return pool[Math.floor(random() * pool.length)];
}

/** Picks from `choices` and remembers it under `key`. Storage can be blocked; then any choice will do. */
export function pickFreshRemembered<T extends string>(key: string, choices: readonly T[]): T {
  let last: string | null = null;
  try {
    last = localStorage.getItem(key);
  } catch {
    // As above.
  }
  const choice = pickFresh(choices, last);
  try {
    localStorage.setItem(key, choice);
  } catch {
    // As above.
  }
  return choice;
}

/**
 * Picks from `choices` each in turn, in a random order, before any comes again: what this device has seen of the
 * round so far is remembered under `key`. A round's last pick never opens the next.
 */
export function pickRoundRemembered<T extends string>(key: string, choices: readonly T[], random = Math.random): T {
  let seen: string[] = [];
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
    // Before rounds, the key held the last pick alone.
    seen = Array.isArray(saved) ? saved.filter((choice) => typeof choice === "string") : [];
  } catch {
    // Storage can be blocked, or hold the old single pick; then a round starts.
  }
  let left = choices.filter((choice) => !seen.includes(choice));
  if (!left.length) {
    const last = seen[seen.length - 1];
    seen = [];
    left = choices.length > 1 ? choices.filter((choice) => choice !== last) : [...choices];
  }
  const choice = left[Math.floor(random() * left.length)];
  try {
    localStorage.setItem(key, JSON.stringify([...seen, choice]));
  } catch {
    // As above.
  }
  return choice;
}
