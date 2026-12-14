import fs from "node:fs";
import path from "node:path";
import type { ReactNode } from "react";
import Link from "next/link";
import T from "@/components/i18n/T";
import { Bilingual } from "@/components/entry/Section";
import { fill, UL } from "@/lib/unicode/labels";

/** The Unicode version the data in public/unicode was built from, read when the page is built. */
export function unicodeVersion(): string {
  try {
    const meta = JSON.parse(fs.readFileSync(path.join(/* turbopackIgnore: true */ process.cwd(), "public", "unicode", "meta.json"), "utf8"));
    return meta.version ?? "";
  } catch {
    return "";
  }
}

// The Unicode section's own pages, which share its name and these tabs: every character, and the inspector.
const TABS = [
  { section: "map", href: "/unicode", label: UL.page.map_tab },
  { section: "inspect", href: "/unicode/inspect", label: UL.page.inspect_tab },
] as const;

// প্রত্নলিপি's other tools (/lipi lists them all), each a page with its own name.
const TOOLS = { han: UL.page.han_tab, cuneify: UL.page.cuneify_tab, bijoy: UL.page.bijoy_tab };

const INTROS = { map: UL.page.map_intro, han: UL.page.han_intro, cuneify: UL.page.cuneify_intro, inspect: UL.page.inspect_intro, bijoy: UL.page.bijoy_intro };

/**
 * The frame of প্রত্নলিপি's tool pages: wider than the reference pages, since the map needs room. The map and the
 * inspector are named ইউনিকোড, with tabs between them; the Han characters, cuneiform and Bijoy pages each have
 * their own name, and no tabs.
 */
export default function UnicodeFrame({ section = "map", children }: { section?: "map" | "han" | "cuneify" | "inspect" | "bijoy"; children: ReactNode }) {
  const version = unicodeVersion();
  const tool = section === "map" || section === "inspect" ? null : TOOLS[section];
  const title = tool ?? UL.page.title;
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
      <h1 className="font-bengali text-4xl font-normal leading-snug tracking-tight">
        <T bn={title.bn} en={title.en} />
      </h1>
      <div className="mt-3 max-w-prose">
        <Bilingual {...fill(INTROS[section], { version })} />
      </div>
      {!tool && (
      <nav aria-label="Unicode" className="mt-6 flex gap-4 overflow-x-auto whitespace-nowrap border-b border-stone-200 text-sm [scrollbar-width:none] dark:border-stone-800">
        {TABS.map((tab) => (
          <Link
            key={tab.section}
            href={tab.href}
            aria-current={tab.section === section ? "page" : undefined}
            className={`-mb-px border-b-2 pb-1.5 ${tab.section === section ? "border-accent text-accent" : "border-transparent hover:text-accent"}`}
          >
            <T bn={tab.label.bn} en={tab.label.en} />
          </Link>
        ))}
      </nav>
      )}
      <div className={tool ? "mt-6" : "mt-4"}>{children}</div>
      <p className="mt-10 text-xs text-muted">
        <Link href="/unicode/credits" className="underline decoration-1 underline-offset-2 hover:text-accent">
          <T bn={UL.page.credits_link.bn} en={UL.page.credits_link.en} />
        </Link>
        {" · "}
        <Link href={section === "han" ? "/guide#han-characters" : section === "cuneify" ? "/guide#cuneiform" : "/guide#unicode"} className="underline decoration-1 underline-offset-2 hover:text-accent">
          <T bn={UL.guide.link.bn} en={UL.guide.link.en} />
        </Link>
      </p>
    </main>
  );
}
