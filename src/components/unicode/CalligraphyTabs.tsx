import Link from "next/link";
import T from "@/components/i18n/T";

const TABS = [
  { section: "type", href: "/lipi/calligraphy", bn: "টাইপ করে", en: "Typeset" },
  { section: "compose", href: "/lipi/calligraphy/compose", bn: "হরফ বেছে সাজানো", en: "Hand-set" },
  { section: "kufic", href: "/lipi/calligraphy/kufic", bn: "চৌকো কুফি", en: "Square Kufic" },
] as const;

/** The calligraphy tool's pages: a line typeset in a font, a panel composed glyph by glyph, and square Kufic on a grid. */
export default function CalligraphyTabs({ section }: { section: "type" | "compose" | "kufic" }) {
  return (
    <nav aria-label="Calligraphy" className="mb-6 flex gap-4 border-b border-stone-200 text-sm dark:border-stone-800">
      {TABS.map((tab) => (
        <Link
          key={tab.section}
          href={tab.href}
          aria-current={tab.section === section ? "page" : undefined}
          className={`-mb-px border-b-2 pb-2 ${tab.section === section ? "border-accent text-accent" : "border-transparent text-stone-600 hover:text-accent dark:text-stone-400"}`}
        >
          <T bn={tab.bn} en={tab.en} />
        </Link>
      ))}
    </nav>
  );
}
