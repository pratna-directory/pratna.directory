"use client";

import { useEffect, useState } from "react";

/**
 * A search bar's placeholder, without its examples in brackets on a phone, where they ran past the bar's edge
 * ("... in the b"). The aria-label keeps the whole of it.
 */
export function useFitPlaceholder(text: string): string {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 639px)");
    const sync = () => setNarrow(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return narrow ? text.replace(/\s*\(.*\)/, "") : text;
}
