"use client";

import { useCallback, useSyncExternalStore } from "react";
import { forget, grade as gradeCard, masteryOf, parseStore, STORAGE_KEY, type Grade, type MasteryStore } from "@/lib/unicode/mastery";

/** One copy of the store for every component on the page, kept in step with other tabs. */
const EMPTY: MasteryStore = {};
let store: MasteryStore | null = null;
const listeners = new Set<() => void>();

function read(): MasteryStore {
  if (store === null) {
    try {
      store = parseStore(localStorage.getItem(STORAGE_KEY));
    } catch {
      store = {};
    }
  }
  return store;
}

function write(next: MasteryStore) {
  store = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Private windows and full storage: progress lasts until the page closes.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    store = parseStore(event.newValue);
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Study progress for every character, kept in this browser only. */
export function useMastery() {
  const current = useSyncExternalStore(subscribe, read, () => EMPTY);
  const grade = useCallback((cp: number, given: Grade) => {
    const now = read();
    write({ ...now, [cp]: gradeCard(masteryOf(now, cp), given, Date.now()) });
  }, []);
  const toggleStar = useCallback((cp: number) => {
    const now = read();
    const each = masteryOf(now, cp);
    write({ ...now, [cp]: { ...each, starred: !each.starred } });
  }, []);
  const reset = useCallback((cps: number[]) => write(forget(read(), cps)), []);
  return { store: current, grade, toggleStar, reset };
}
