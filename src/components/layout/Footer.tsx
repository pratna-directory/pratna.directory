import Link from "next/link";
import T from "@/components/i18n/T";
import { GITHUB_URL, LICENSE_URL } from "@/lib/site";
import NavLink from "./NavLink";

const TARGET =
  "inline-flex h-9 min-w-6 shrink-0 items-center justify-center px-0.5 focus-visible:-outline-offset-2 sm:h-10";
const LINK = `${TARGET} hover:text-accent`;

export default function Footer() {
  return (
    // A shade darker than the muted grey, which was faint at this size; on a phone the pages and the project's links
    // take a line each, rather than one line that scrolled out of sight.
    <footer className="flex shrink-0 items-center justify-between gap-4 whitespace-nowrap border-t border-stone-200 px-4 py-1 text-xs text-stone-600 dark:border-stone-800 dark:text-stone-300 sm:h-10 sm:py-0 sm:px-6">
      <Link href="/" className={`hidden shrink-0 sm:inline-flex ${LINK}`}>
        <T bn="প্রত্ন" en="Pratna" />
      </Link>
      {/* On a phone the name is hidden and this is the footer's only child: it fills the row, so the swashes end it. */}
      <div className="flex min-w-0 flex-1 items-center gap-3 sm:flex-none sm:gap-4">
        <nav className="flex min-w-0 flex-col items-start sm:flex-row sm:items-center sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3">
          <NavLink href="/abbreviations" bn="সংকেত" en="Abbreviations" className={TARGET} />
          <NavLink href="/pronunciation" bn="উচ্চারণ" en="Pronunciation" className={TARGET} />
          <NavLink href="/languages" bn="ভাষা" en="Languages" className={TARGET} />
          <NavLink href="/revisions" bn="সংস্করণ" en="Revisions" className={TARGET} />
          <NavLink href="/methodology" bn="পদ্ধতি" en="Methodology" className={TARGET} />
          </div>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <div className="flex items-center gap-2 sm:gap-3">
          {GITHUB_URL ? (
            <a href={GITHUB_URL} className={LINK}>
              GitHub
            </a>
          ) : (
            <span>GitHub</span>
          )}
          <span aria-hidden="true">·</span>
          <a href={LICENSE_URL} rel="license" aria-label="CC BY-NC-SA 4.0" className={LINK}>
            CC&nbsp;BY-NC-SA 4.0
          </a>
          </div>
        </nav>
        {/* Three crayon swashes, the footer's last mark on every page, as they are on every theme but the inverted one,
            where they're white: a background (styles/typography.css, .swashes), so a page loads only the one it shows.
            Their textures are in the files themselves. */}
        <span aria-hidden="true" className="swashes ml-auto aspect-[781/403] h-6 shrink-0 bg-contain bg-no-repeat" />
      </div>
    </footer>
  );
}
