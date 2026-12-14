import Link from "next/link";
import T from "@/components/i18n/T";

const TABS = [
  { href: "/pronunciation", bn: "বাংলা লিপি ও উচ্চারণ", en: "Bengali key" },
  { href: "/pronunciation/ipa", bn: "আন্তর্জাতিক ধ্বনিলিপি (IPA)", en: "IPA chart" },
] as const;

/** The pronunciation pages' tabs, the same on each: the Bengali key, then the IPA chart. */
export default function PronunciationTabs({ current }: { current: (typeof TABS)[number]["href"] }) {
  return (
    <nav aria-label="Pronunciation" className="mb-2 mt-6 flex gap-4 overflow-x-auto whitespace-nowrap border-b border-stone-200 text-sm [scrollbar-width:none] dark:border-stone-800">
      {TABS.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.href === current ? "page" : undefined}
          className={`-mb-px border-b-2 pb-1.5 ${tab.href === current ? "border-accent text-accent" : "border-transparent hover:text-accent"}`}
        >
          <T bn={tab.bn} en={tab.en} />
        </Link>
      ))}
    </nav>
  );
}
