"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Registers the service worker (public/sw.js) in production, and keeps the browser's theme colour,
 * which tints the status bar of the installed app, the same as the page's background: light, dark,
 * or an entry's own special theme.
 */
export default function AppSetup() {
  const pathname = usePathname();

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    } else {
      // While developing, a worker left by a production build would serve stale pages.
      navigator.serviceWorker.getRegistrations().then((registrations) => registrations.forEach((registration) => registration.unregister()));
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      const ground = getComputedStyle(root).getPropertyValue("--color-ground").trim();
      if (!ground) return;
      document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute("content", ground));
    };
    sync();
    // The theme switch changes the class on <html>.
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, [pathname]);

  return null;
}
