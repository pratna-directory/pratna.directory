"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import TransitionLink from "./TransitionLink";
import { usePathname } from "next/navigation";
import T from "@/components/i18n/T";

const CURRENT = "text-accent underline decoration-1 underline-offset-4";
const IDLE = "hover:text-accent";

/** A nav link that marks itself as the current page, and its section's pages unless `exact`. */
export default function NavLink({
  href,
  bn,
  en,
  className = "",
  exact: only = false,
}: {
  href: string;
  bn: ReactNode;
  en: ReactNode;
  className?: string;
  /** Marked on its own page only, as প্রত্নশাস্ত্র's library, whose address starts every book's. */
  exact?: boolean;
}) {
  const pathname = usePathname();
  // A section's link stays marked on its pages, such as /unicode on /unicode/inspect.
  const exact = pathname === href;
  const current = exact || (!only && href !== "/" && pathname.startsWith(`${href}/`));
  // Between the faces' pages (the homepage, the index, the library), the move is a view transition.
  const Anchor = href === "/kosha" || href === "/shastra" ? TransitionLink : Link;
  return (
    <Anchor
      href={href}
      aria-current={exact ? "page" : current ? "true" : undefined}
      className={`${className} ${current ? CURRENT : IDLE}`}
    >
      <T bn={bn} en={en} />
    </Anchor>
  );
}
