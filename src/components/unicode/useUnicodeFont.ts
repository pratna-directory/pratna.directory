"use client";

import { useCallback, useSyncExternalStore } from "react";
import { fontMode, type FontMode, type FontModeInfo } from "@/lib/unicode/fontModes";

const KEY = "pratnakosha-unicode-font";
const listeners = new Set<() => void>();
let current: FontMode | null = null;

function read(): FontMode {
  if (current === null) {
    try {
      current = fontMode(localStorage.getItem(KEY)).id;
    } catch {
      current = "site";
    }
  }
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The font the Unicode pages draw characters in, remembered in this browser and shared by every part of the page. */
export function useUnicodeFont(): [FontModeInfo, (id: FontMode) => void] {
  const id = useSyncExternalStore(subscribe, read, () => "site" as FontMode);
  const set = useCallback((next: FontMode) => {
    current = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Lasts until the page closes.
    }
    listeners.forEach((listener) => listener());
  }, []);
  return [fontMode(id), set];
}
