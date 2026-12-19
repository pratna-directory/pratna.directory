import type { Metadata } from "next";
import Link from "next/link";
import { Bilingual, Section } from "@/components/entry/Section";
import T from "@/components/i18n/T";
import PageShell from "@/components/layout/PageShell";
import NameSearch from "@/components/search/NameSearch";
import { groupByInitial, originIndex, rootIndex, type NameRef } from "@/lib/data/catalog";
import { getSearchIndex } from "@/lib/data/indexer";
import { getAllEntries } from "@/lib/data/loader";
import { toBnDigits } from "@/lib/format";
import { LANGUAGES } from "@/lib/reference/languages";
import { canonical } from "@/lib/seo";
import { KOSHA_DESCRIPTION, KOSHA_LIST_MEANINGS } from "@/lib/site";

// Searches have their own addresses (/kosha?q=...), and all of them are this one page to a search engine.
export const metadata: Metadata = { title: "প্রত্নকোষ", description: KOSHA_DESCRIPTION, ...canonical("/kosha") };

// Rendered per request so /kosha?q=... links arrive with their results already in the HTML.
export const dynamic = "force-dynamic";

function NameLinks({ names }: { names: NameRef[] }) {
  return (
    <span className="flex flex-wrap gap-x-3">
      {names.map((name) => (
        <Link key={name.slug} href={`/entry/${name.slug}`} className="hover:text-accent hover:underline">
          <T bn={name.bn} en={name.latin} />
        </Link>
      ))}
    </span>
  );
}

export default function KoshaPage() {
  const entries = getAllEntries();
  const letters = groupByInitial(getSearchIndex());
  const roots = rootIndex(entries);
  const origins = originIndex(entries);

  // প্রত্নকোষ's own page: the homepage's name and search at the top, and under them its results, or with nothing
  // searched, the index, sliding up.
  return (
    <NameSearch rows={getSearchIndex()} listing>
      <div className="flex flex-1 flex-col [view-transition-name:face-panel]">
    <PageShell bn="সূচি" en="Index">
      <p className="text-sm text-muted">
        <T bn={`${toBnDigits(entries.length)}টি ভুক্তি`} en={`${entries.length} entries`} />
      </p>
      <nav className="mt-2 flex flex-wrap gap-x-4 text-sm">
        <a href="#names" className="hover:text-accent">
          <T bn="নাম" en="Names" />
        </a>
        <a href="#roots" className="hover:text-accent">
          <T bn="ধাতু" en="Roots" />
        </a>
        <a href="#origins" className="hover:text-accent">
          <T bn="উৎসভাষা" en="Languages of origin" />
        </a>
      </nav>

      <Section id="names" bn="বাংলা বর্ণক্রমে নাম" en="Names, in Bengali alphabetical order">
        <div className="space-y-5">
          {letters.map(({ letter, rows }) => (
            <div key={letter}>
              <h3 className="font-bengali text-sm font-normal text-muted">{letter}</h3>
              <ul className="divide-y divide-stone-200 dark:divide-stone-800">
                {rows.map((row) => (
                  <li key={row.slug}>
                    <Link href={`/entry/${row.slug}`} className="group block py-2">
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-bengali text-xl text-accent decoration-1 underline-offset-4 group-hover:underline">{row.bn}</span>
                        <span className="italic text-stone-600 dark:text-stone-400">{row.latin}</span>
                      </span>
                      {KOSHA_LIST_MEANINGS && (
                        <span className="block text-sm text-stone-600 dark:text-stone-400">
                          <span lang="bn" className="lang-bn font-bengali">
                            {row.glossBn}
                          </span>
                          <span className="lang-en">{row.glossEn}</span>
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Section id="roots" bn="ধাতু অনুযায়ী" en="By root">
        <Bilingual
          bn="একাধিক উৎসের নাম প্রতিটি ধাতুর নিচে আলাদাভাবে আছে। কম নিশ্চিত উৎসও এখানে আছে; প্রত্যাখ্যাত উৎস নেই।"
          en="A name with several origins appears under each root. Less certain origins are included, and rejected ones aren't."
        />
        <ul className="mt-3 divide-y divide-stone-200 dark:divide-stone-800">
          {roots.map(({ root, gloss, names }) => (
            <li key={root} className="py-2">
              <p className="text-sm">
                {root}
                {(gloss?.bn || gloss?.en) && (
                  <span className="text-muted">
                    {" ‘"}
                    <T bn={gloss.bn || gloss.en} en={gloss.en || gloss.bn} />
                    {"’"}
                  </span>
                )}
              </p>
              <NameLinks names={names} />
            </li>
          ))}
        </ul>
      </Section>

      <Section id="origins" bn="উৎসভাষা অনুযায়ী" en="By language of origin">
        <Bilingual
          bn="প্রতিটি উৎসের প্রথম লিখিত ধাপের ভাষা ধরে সাজানো।"
          en="Sorted by the language of the first written stage of each origin."
        />
        <ul className="mt-3 divide-y divide-stone-200 dark:divide-stone-800">
          {origins.map(({ code, names }) => (
            <li key={code} className="grid gap-x-4 py-2 sm:grid-cols-[12rem_1fr]">
              <span className="text-sm text-muted">
                <T bn={LANGUAGES[code]?.bn ?? code} en={LANGUAGES[code]?.en ?? code} />
              </span>
              <NameLinks names={names} />
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm">
          <Link href="/languages" className="underline decoration-1 underline-offset-2 hover:text-accent">
            <T bn="এই অভিধানের সব ভাষা" en="All languages in this dictionary" />
          </Link>
        </p>
      </Section>
    </PageShell>
      </div>
    </NameSearch>
  );
}
