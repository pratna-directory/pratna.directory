import type { ReactNode } from "react";
import Link from "next/link";
import UnicodeLogo from "@/components/brand/UnicodeLogo";
import CalligraphyIcon from "./CalligraphyIcon";
import T from "@/components/i18n/T";
import { onDemandFor } from "@/lib/fonts/onDemand";
import { UL } from "@/lib/unicode/labels";

const XSUX = onDemandFor("Xsux")!;
const HANT = onDemandFor("Hant")!;

interface Tool {
  href: string;
  icon: ReactNode;
  name: { bn: string; en: string };
  about: { bn: string; en: string };
}

/**
 * প্রত্নলিপি's tools, each with its mark: Unicode's, the character 古 the site's mark was drawn from, for the Han characters, the cuneiform sign
 * 𒌌 (U+1230C, U.GUD), and প্রত্ন as Bijoy stores it, cÖZœ, for the converter.
 */
const TOOLS: Tool[] = [
  {
    href: "/unicode",
    icon: <UnicodeLogo className="h-10 w-auto" />,
    name: { bn: "ইউনিকোড মানচিত্র", en: "The Unicode map" },
    about: { bn: "ইউনিকোডের প্রতিটি অক্ষর, লিপি আর ব্লক ধরে।", en: "Every character in Unicode, by script and block." },
  },
  {
    href: "/lipi/han",
    icon: (
      <span lang="zh-Hant" className="text-5xl leading-none" style={{ fontFamily: HANT.fontFamily }}>
        古
      </span>
    ),
    name: UL.page.han_tab,
    about: { bn: "রেডিক্যাল আর স্ট্রোকের সংখ্যা ধরে হান অক্ষর।", en: "Han characters by radical and stroke count." },
  },
  {
    href: "/lipi/cuneiform",
    icon: (
      <span className="text-5xl leading-none" style={{ fontFamily: XSUX.fontFamily }}>
        𒌌
      </span>
    ),
    name: UL.page.cuneify_tab,
    about: { bn: "প্রতিবর্ণীকরণ থেকে কীলকলিপি, আর কীলকলিপি থেকে তার পাঠ।", en: "Transliteration to cuneiform, and cuneiform back to its readings." },
  },
  {
    href: "/lipi/bijoy",
    icon: <span className="text-4xl leading-none">cÖZœ</span>,
    name: UL.page.bijoy_tab,
    about: { bn: "বিজয়ে (এএনএসআই) লেখা বাংলা থেকে ইউনিকোড, আর ইউনিকোড থেকে বিজয়।", en: "Bengali typed in Bijoy (ANSI) to Unicode, and Unicode to Bijoy." },
  },
  {
    href: "/lipi/calligraphy",
    icon: <CalligraphyIcon className="h-12 w-auto" />,
    name: { bn: "আরবি ক্যালিগ্রাফি", en: "Arabic calligraphy" },
    about: { bn: "আরবি লেখা ক্যালিগ্রাফির ফন্টে, হরফ বেছে সাজানো নকশা, আর চৌকো কুফি।", en: "Arabic in calligraphic fonts, panels set letter by letter, and square Kufic." },
  },
];

/** The tools as cards, two to a row on phones, three and then five on wider screens, each mark in the accent colour. */
export default function LipiTools() {
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
      <link rel="stylesheet" href={XSUX.stylesheet} precedence="default" />
      <link rel="stylesheet" href={HANT.stylesheet} precedence="default" />
      {TOOLS.map((tool) => (
        <li key={tool.href} className="flex">
          <Link
            href={tool.href}
            className="group flex w-full flex-col items-center border border-stone-300 px-3 pb-4 pt-5 text-center transition-colors hover:border-accent dark:border-stone-700"
          >
            <span aria-hidden="true" className="flex h-14 items-center justify-center text-accent">
              {tool.icon}
            </span>
            <span className="mt-3 group-hover:text-accent">
              <T bn={tool.name.bn} en={tool.name.en} />
            </span>
            <span className="mt-1 text-xs leading-relaxed text-muted">
              <T bn={tool.about.bn} en={tool.about.en} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
