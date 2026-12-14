"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { SHASTRA_LISTED, faceOf, type Face } from "@/lib/site";

const EVENT = "pratnakosha:face";

/** Tells the top bar the homepage's face changed, since the homepage changes its address without a navigation. */
export function announceFace() {
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("popstate", onChange);
  };
}

const homeTab = () => new URLSearchParams(window.location.search).get("face");
const homeFace = (): Face => (SHASTRA_LISTED && homeTab() === "shastra" ? "shastra" : "kosha");

/**
 * Whether the homepage's chosen tab is a face, প্রত্নকোষ or প্রত্নশাস্ত্র, whose links the top bar then shows. With
 * none chosen, or প্রত্নক্রম or প্রত্নলিপি, it's the whole of প্রত্ন, and the bar shows none.
 */
export function useHomeFaceChosen(): boolean {
  return useSyncExternalStore(subscribe, () => homeTab() === "kosha" || homeTab() === "shastra", () => false);
}

/**
 * The face a page belongs to: its address's, or on the homepage the face chosen there (/?face=shastra). Read from
 * the address in the browser rather than with useSearchParams, which would keep every page from being built ahead.
 */
export function usePageFace(): Face {
  const pathname = usePathname();
  const onHome = useSyncExternalStore(subscribe, homeFace, () => "kosha" as Face);
  return pathname === "/" ? onHome : faceOf(pathname);
}
