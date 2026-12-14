"use client";

import { useSyncExternalStore } from "react";
import T from "@/components/i18n/T";

const STORAGE_KEY = "pratnakosha-reading";
const CHANGE_EVENT = "pratnakosha-reading-change";

const isParallel = () => document.documentElement.dataset.reading === "parallel";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

function setParallel(on: boolean) {
  if (on) document.documentElement.dataset.reading = "parallel";
  else delete document.documentElement.dataset.reading;
  try {
    localStorage.setItem(STORAGE_KEY, on ? "parallel" : "single");
  } catch {
    // It still changes for this visit; it just won't be remembered.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/**
 * Both languages at once: each text of an event with its twin under it (`.parallel` in typography.css), which shows
 * where the two say different things. Remembered, and set before first paint by the layout's script.
 */
export default function ParallelToggle() {
  const on = useSyncExternalStore(subscribe, isParallel, () => false);
  return (
    <button
      type="button"
      onClick={() => setParallel(!on)}
      aria-pressed={on}
      className={`inline-flex h-8 shrink-0 items-center border px-2.5 text-xs transition-colors ${
        on ? "border-accent bg-accent text-ground" : "border-stone-300 text-stone-600 hover:text-accent dark:border-stone-700 dark:text-stone-400"
      }`}
    >
      <T bn="দুই ভাষা পাশাপাশি" en="Both languages" />
    </button>
  );
}
