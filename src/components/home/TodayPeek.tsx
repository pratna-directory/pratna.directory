"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * The day's row, peeking up from under the first screen: while the reader is at the top of the homepage it rises a
 * little and settles, over and over, as a phone's app drawer hints it can be pulled up. It rests once they scroll,
 * and for those who ask for less motion it never moves (see .today-peek in typography.css).
 */
export default function TodayPeek({ children }: { children: ReactNode }) {
  const [top, setTop] = useState(false);
  useEffect(() => {
    const sync = () => setTop(window.scrollY < 8);
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    return () => window.removeEventListener("scroll", sync);
  }, []);
  return <div className={top ? "today-peek" : undefined}>{children}</div>;
}
