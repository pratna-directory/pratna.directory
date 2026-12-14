"use client";

import { useEffect } from "react";
import T from "@/components/i18n/T";

/**
 * On the offline page: reloads by itself the moment the connection comes back, so the page that
 * was asked for shows, and offers a button to try at once.
 */
export default function RetryOnline() {
  useEffect(() => {
    const reload = () => window.location.reload();
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, []);

  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="mt-4 border border-accent px-4 py-1.5 text-sm text-accent hover:bg-accent hover:text-[var(--color-ground)]"
    >
      <T bn="আবার চেষ্টা করুন" en="Try again" />
    </button>
  );
}
