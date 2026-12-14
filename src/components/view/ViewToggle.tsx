"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import T from "@/components/i18n/T";

export type ViewMode = "simple" | "detailed";

const STORAGE_KEY = "pratnakosha-view";
const CHANGE_EVENT = "pratnakosha-view-change";

const readView = (): ViewMode =>
  document.documentElement.dataset.view === "simple" ? "simple" : "detailed";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

function setView(next: ViewMode) {
  document.documentElement.dataset.view = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // The view still changes for this visit; it just won't be remembered.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function ToggleButton({ value, children }: { value: ViewMode; children: ReactNode }) {
  const active = useSyncExternalStore(subscribe, readView, () => "detailed" as ViewMode) === value;
  return (
    <button
      type="button"
      onClick={() => setView(value)}
      aria-pressed={active}
      className={`inline-flex h-8 items-center px-2.5 transition-colors ${
        active
          ? "bg-accent text-ground"
          : "text-stone-600 hover:text-accent dark:text-stone-400"
      }`}
    >
      {children}
    </button>
  );
}

/** Both views are in the page; CSS on html[data-view] shows one, so neither flashes on load. */
export default function ViewToggle() {
  return (
    <div role="group" className="inline-flex shrink-0 border border-stone-300 text-xs dark:border-stone-700">
      <ToggleButton value="simple">
        <T bn="সহজ" en="Simple" />
      </ToggleButton>
      <ToggleButton value="detailed">
        <T bn="বিস্তারিত" en="Detailed" />
      </ToggleButton>
    </div>
  );
}

/** A plain link at the foot of the simple view, for readers who want the full entry. */
export function ShowDetailedLink() {
  return (
    <button
      type="button"
      onClick={() => {
        setView("detailed");
        window.scrollTo({ top: 0 });
      }}
      className="inline-flex h-9 items-center underline decoration-1 underline-offset-4 hover:text-accent"
    >
      <T bn="পুরো বিবরণ দেখুন" en="See the full entry" />
    </button>
  );
}
