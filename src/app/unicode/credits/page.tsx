import type { Metadata } from "next";
import Link from "next/link";
import T from "@/components/i18n/T";
import { Bilingual } from "@/components/entry/Section";
import PageShell from "@/components/layout/PageShell";
import { unicodeVersion } from "@/components/unicode/UnicodeFrame";
import { UL, type Label } from "@/lib/unicode/labels";
import { canonical } from "@/lib/seo";

const C = UL.credits;

export const metadata: Metadata = { title: `${C.title.bn} — প্রত্নলিপি`, ...canonical("/unicode/credits") };

const LINK = "underline decoration-1 underline-offset-2 hover:text-accent";
const text = (label: Label) => <T bn={label.bn} en={label.en} />;

function Source({ name, href, about }: { name: string; href: string; about: Label }) {
  return (
    <li>
      <a href={href} rel="noopener" className={LINK}>
        {name}
      </a>
      <div className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">{text(about)}</div>
    </li>
  );
}

/** Where the Unicode section's data and fonts come from, and their licences. Its words are in data/unicode-labels.json. */
export default function UnicodeCreditsPage() {
  const version = unicodeVersion();
  return (
    <PageShell bn={C.title.bn} en={C.title.en}>
      <Bilingual bn={C.intro.bn} en={C.intro.en} />

      <ul className="mt-6 space-y-4">
        <Source name={`Unicode Character Database ${version}`} href="https://www.unicode.org/ucd/" about={C.ucd} />
        <Source name="Unihan Database (UAX #38)" href="https://www.unicode.org/reports/tr38/" about={C.unihan} />
        <Source name="Unikemet (UAX #57)" href="https://www.unicode.org/reports/tr57/" about={C.unikemet} />
        <Source name="Unicode Security Mechanisms (UTS #39)" href="https://www.unicode.org/reports/tr39/" about={C.security} />
        <Source name="Unicode Emoji (UTS #51)" href="https://www.unicode.org/reports/tr51/" about={C.emoji} />
      </ul>

      <p className="mt-4 text-sm">
        {text(C.licence_lead)}
        <a href="https://www.unicode.org/license.txt" rel="noopener" className={LINK}>
          Unicode License v3
        </a>
        . © Unicode, Inc. Unicode and the Unicode Logo are registered trademarks of Unicode, Inc. in the United States and other countries.
      </p>

      <ul className="mt-6 space-y-4">
        <Source name="HTML 4 character entity references" href="https://www.w3.org/TR/html4/sgml/entities.html" about={C.html} />
      </ul>

      <h2 className="mt-10 text-lg">{text(C.cuneify_heading)}</h2>
      <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">{text(C.cuneify_intro)}</p>
      <ul className="mt-4 space-y-4">
        <Source name="Cuneify (Andrew Senior)" href="https://andrewsenior.com/cuneify/" about={C.cuneify} />
        <Source name="ORACC Global Sign List" href="https://github.com/oracc/coredata/blob/master/sign/ogsl-sl.xml" about={C.ogsl} />
        <Source name="Oracc" href="https://oracc.museum.upenn.edu/" about={C.oracc_counts} />
        <Source name="electronic Babylonian Library (eBL)" href="https://www.ebl.lmu.de/signs" about={C.ebl_signs} />
        <Source name="Oracc Sign List (OSL) and ePSD2" href="https://oracc.museum.upenn.edu/epsd2/" about={C.osl} />
        <Source name="Electronic Text Corpus of Sumerian Literature (ETCSL)" href="https://etcsl.orinst.ox.ac.uk/" about={C.etcsl_counts} />
        <Source name="Cuneiform fonts" href="https://www.hethport.uni-wuerzburg.de/cuneifont/" about={C.cuneiform_fonts} />
      </ul>

      <h2 className="mt-10 text-lg">{text(C.han_heading)}</h2>
      <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">{text(C.han_intro)}</p>
      <ul className="mt-4 space-y-4">
        <Source name="Unihan: kRSUnicode" href="https://www.unicode.org/reports/tr38/#kRSUnicode" about={C.rs} />
        <Source name="CC-CEDICT" href="https://cc-cedict.org/" about={C.cedict} />
        <Source
          name="KANJIDIC2 and JMdict, Electronic Dictionary Research and Development Group"
          href="https://www.edrdg.org/edrdg/licence.html"
          about={C.edrdg}
        />
        <Source name="Make Me a Hanzi" href="https://github.com/skishore/makemeahanzi" about={C.strokes} />
        <Source name="BabelStone IDS" href="https://www.babelstone.co.uk/CJK/IDS.HTML" about={C.ids} />
        <Source name="SUBTLEX-CH (Cai & Brysbaert, 2010)" href="https://doi.org/10.1371/journal.pone.0010729" about={C.subtlex} />
        <Source name="HSK 3.0 (GF 0025-2021), TOCFL, Jōyō kanji list, JLPT levels" href="https://www.chinesetest.cn/" about={C.levels} />
      </ul>
      <p className="mt-4 text-sm text-stone-600 dark:text-stone-400">{text(C.speech)}</p>

      <h2 className="mt-10 text-lg">{text(C.fonts_heading)}</h2>
      <ul className="mt-4 space-y-4">
        <Source name="GNU Unifont 18.0.01, Roman Czyborra, Paul Hardy and others" href="https://unifoundry.com/unifont/" about={C.unifont} />
        <Source name="Last Resort, Unicode, Inc." href="https://github.com/unicode-org/last-resort-font" about={C.last_resort} />
        <Source name="Noto Serif SC, TC, HK and JP, Google" href="https://fonts.google.com/noto" about={C.noto_cjk} />
      </ul>

      <p className="mt-6 text-sm text-stone-600 dark:text-stone-400">{text(C.site_fonts)}</p>

      <p className="mt-8 text-sm">
        <Link href="/unicode" className={LINK}>
          {text(C.back)}
        </Link>
      </p>
    </PageShell>
  );
}
