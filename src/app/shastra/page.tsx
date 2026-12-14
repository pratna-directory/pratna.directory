import type { Metadata } from "next";
import Link from "next/link";
import PageShell from "@/components/layout/PageShell";
import { Suspense } from "react";
import NameSearch from "@/components/search/NameSearch";
import T from "@/components/i18n/T";
import { Bilingual } from "@/components/entry/Section";
import { getScriptProfile } from "@/lib/scripts/registry";
import { onDemandFor } from "@/lib/fonts/onDemand";
import { chapterHref, chapterRefs, getWorks } from "@/lib/shastra/load";
import { toBnDigits } from "@/lib/format";
import type { Bilingual as BilingualText, ShastraShelf, ShastraWork } from "@/lib/shastra/types";
import { AGES, ageOf, filterKey, languageOf, languageTitle, TRADITIONS, traditionOf, viewOf, type Group, type View } from "@/lib/shastra/catalogue";
import ContentsIndex from "@/components/shastra/ContentsIndex";
import Lifeline, { LifelineKey } from "@/components/shastra/Lifeline";
import { LIFELINES } from "@/lib/shastra/lifelines";
import type { ISO15924ScriptCode } from "@/types/pratnakosha";

// Unlisted while it's being tested: reachable by its address, but not linked, indexed or in the sitemap.
export const metadata: Metadata = { title: "প্রত্নশাস্ত্র", robots: { index: false, follow: false } };

/** A shelf of the library, with the works on it and the shelves below it. */
interface Shelf {
  shelf: ShastraShelf;
  path: ShastraShelf[];
  works: ShastraWork[];
  shelves: Shelf[];
}

/** A run of the library's list: a shelf with its heading, or works standing on their own. */
type Item = { shelf: Shelf } | { works: ShastraWork[] };

/** Recensions known to exist that the library doesn't have, by shelf, so a shelf says what's missing from it. */
const MISSING: Record<string, BilingualText[]> = {
  "veda-samaveda": [{ bn: "জৈমিনীয় সংহিতা: এর ডিজিটাল পাঠ এখনও মেলেনি", en: "Jaiminīya Saṃhitā: no digital text of it has been found yet" }],
  "hebrew-bible": [
    { bn: "গে'এজ বাইবেলের প্রথম রাজাবলি, বারুক, নহিমিয়ার ৫–১৩ আর ৪ এজরার ১–১০ অধ্যায়: এদের ডিজিটাল পাঠ এখনও মেলেনি", en: "The Geʿez Bible's 1 Kings, Baruch, Nehemiah 5–13 and 4 Ezra 1–10: no digital text of them has been found yet" },
    { bn: "গে'এজ বাইবেলের সিনোদোস, ক্লেমেন্টের বই আর দিদাস্কালিয়া (গির্জার বিধানের বই): এদের ডিজিটাল পাঠ এখনও মেলেনি", en: "The Geʿez Bible's Sinodos, Book of Clement and Didascalia (books of church order): no digital text of them has been found yet" },
  ],
};

const earliest = (shelf: Shelf): number => Math.min(...shelf.works.map((work) => work.period), ...shelf.shelves.map(earliest));
const anchorOf = (path: ShastraShelf[], within: string) => `${within}shelf-${path.map((shelf) => shelf.id).join("-")}`;
const countOf = (shelf: Shelf): number => shelf.works.length + shelf.shelves.reduce((sum, each) => sum + countOf(each), 0);

/** The works under the view's headings, in the headings' order; a heading without works is left out. */
function groupsOf(works: ShastraWork[], view: View): Array<Group & { works: ShastraWork[] }> {
  if (view === "tradition") return TRADITIONS.map((tradition) => ({ ...tradition, works: works.filter((work) => traditionOf(work) === tradition.id) })).filter((group) => group.works.length);
  if (view === "age") return AGES.map((age) => ({ ...age, works: works.filter((work) => ageOf(work) === age.id) })).filter((group) => group.works.length);
  // Languages in the order of their earliest work (the works come in the order they were written).
  const languages = [...new Set(works.map(languageOf))];
  return languages.map((id) => ({ id, title: languageTitle(id), works: works.filter((work) => languageOf(work) === id) }));
}

/** Everything a card may be found by in the filter: its names, its shelves', its tradition's and its language's. */
function keyOf(work: ShastraWork): string {
  const tradition = TRADITIONS.find((each) => each.id === traditionOf(work))?.title;
  const named = [work.title, work.shelfTitle, ...(work.shelf ?? []).map((shelf) => shelf.title), work.author, tradition, languageTitle(languageOf(work))];
  return filterKey([...named.flatMap((name) => (name ? [name.bn, name.en] : [])), ...work.originalTitles.map((title) => title.text)]);
}

/**
 * The works as the library shows them. A top shelf of shelves (the Vedas) only keeps them together, without a
 * heading, which would seem to hold the works after it too; the shelves under it (Ṛgveda, Yajurveda and its Black
 * and White) have their headings, set in from the left, and so does a top shelf of works (the Talmud). Each group
 * stands where its earliest work would; shelves go in their set order, works in the order they were written.
 */
function arrange(works: ShastraWork[]): Array<{ at: number; items: Item[] }> {
  const top: Shelf[] = [];
  const loose: ShastraWork[] = [];
  for (const work of works) {
    if (!work.shelf?.length) {
      loose.push(work);
      continue;
    }
    let level = top;
    let node: Shelf | undefined;
    work.shelf.forEach((shelf, index) => {
      node = level.find((each) => each.shelf.id === shelf.id);
      if (!node) {
        node = { shelf, path: work.shelf!.slice(0, index + 1), works: [], shelves: [] };
        level.push(node);
      }
      level = node.shelves;
    });
    node!.works.push(work);
  }
  const order = (shelf: Shelf) => {
    shelf.works.sort((a, b) => a.period - b.period);
    shelf.shelves.sort((a, b) => a.shelf.order - b.shelf.order);
    shelf.shelves.forEach(order);
  };
  top.forEach(order);
  const groups = [
    ...top.map((shelf) => ({ at: earliest(shelf), items: shelf.works.length ? [{ shelf }] : shelf.shelves.map((child) => ({ shelf: child })) })),
    ...loose.map((work) => ({ at: work.period, items: [{ works: [work] }] })),
  ];
  return groups.sort((a, b) => a.at - b.at);
}

function WorkCard({ work, onShelf }: { work: ShastraWork; onShelf: boolean }) {
  // Under a shelf's heading a work goes by its name there (Taittirīya Saṃhitā); elsewhere by its own title.
  const name = onShelf && work.shelfTitle ? work.shelfTitle : work.title;
  return (
    <li data-key={keyOf(work)} className="border-t border-stone-200 pt-4 dark:border-stone-800">
      <Link href={`/shastra/${work.slug}`} className="group block">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          {work.originalTitles.slice(0, 1).map((title) => {
            const profile = getScriptProfile(title.script as ISO15924ScriptCode);
            const font = onDemandFor(profile.code, title.font);
            // A Sanskrit title in Bengali script is already the Bengali heading, so it shows in English mode only.
            return (
              <span key={title.text} lang={title.lang} dir={profile.direction} className={`${profile.cssClass} text-xl ${title.script === "Beng" ? "lang-en" : ""}`} style={font && { fontFamily: font.fontFamily }}>
                {font && <link rel="stylesheet" href={font.stylesheet} precedence="default" />}
                {title.text}
              </span>
            );
          })}
          <span className="font-bengali text-xl group-hover:text-accent">
            <T bn={name.bn} en={name.en} />
          </span>
        </div>
        {/* One line under the title: who, when, and how much (the versions are named on the work's own page). */}
        <p className="mt-1 text-sm text-muted">
          <T
            bn={`${work.author.bn} · ${work.date.bn} · ${toBnDigits(work.versions.length)}টি সংস্করণ · ${toBnDigits(chapterRefs(work).length)}টি অধ্যায়`}
            en={`${work.author.en} · ${work.date.en} · ${work.versions.length} ${work.versions.length === 1 ? "version" : "versions"} · ${chapterRefs(work).length} chapters`}
          />
        </p>
        {/* Its lifeline, 3500 BCE to now as on every card (src/lib/shastra/lifelines.ts). */}
        {LIFELINES[work.slug] && <Lifeline life={LIFELINES[work.slug]} className="mt-3" />}
      </Link>
      {/* Texts of their own inside the work, such as the Gītā in the Mahābhārata, and its khila: a way straight in. */}
      {work.inner?.map((inner) => (
        <p key={inner.id} className="mt-2 text-sm">
          <Link href={chapterHref(work, inner.from)} className="border-l-2 border-accent pl-2 text-accent hover:underline">
            <T bn={`এর ভেতরে: ${inner.title.bn}`} en={`Within it: ${inner.title.en}`} />
          </Link>
        </p>
      ))}
      {work.khila?.map((khila) => {
        const first = work.sections.find((section) => khila.sections.includes(section.id))?.chapters[0];
        return first ? (
          <p key={khila.title.en} className="mt-2 text-sm">
            <Link href={chapterHref(work, first.ref)} className="border-l-2 border-dashed border-accent pl-2 text-accent hover:underline">
              <T bn={`খিল: ${khila.title.bn}`} en={`Khila: ${khila.title.en}`} />
            </Link>
          </p>
        ) : null;
      })}
    </li>
  );
}

/**
 * A shelf with its heading, set in from the left with a line, so it reads as holding only what's inside it. Folded
 * (in the age and language views, where shelves would repeat) it's its heading and count until opened.
 */
function ShelfBlock({ node, depth, folded, within }: { node: Shelf; depth: number; folded: boolean; within: string }) {
  const anchor = anchorOf(node.path, within);
  // The shelf's own name in its script (Ša nagba īmuru in cuneiform), before its heading, as on a work's card.
  const original = node.shelf.original;
  const profile = original ? getScriptProfile(original.script as ISO15924ScriptCode) : null;
  const font = original && profile ? onDemandFor(profile.code, original.font) : undefined;
  const heading = (
    <>
      {original && profile && (
        <span lang={original.lang} dir={profile.direction} className={profile.cssClass} style={font && { fontFamily: font.fontFamily }}>
          {font && <link rel="stylesheet" href={font.stylesheet} precedence="default" />}
          {original.text}
        </span>
      )}
      <a href={`#${anchor}`} className="hover:text-accent">
        <T bn={node.shelf.title.bn} en={node.shelf.title.en} />
      </a>
    </>
  );
  const body = (
    <>
      {node.works.length > 0 && (
        <ul className="mt-3 space-y-4">
          {node.works.map((work) => (
            <WorkCard key={work.slug} work={work} onShelf />
          ))}
        </ul>
      )}
      {MISSING[node.path.map((shelf) => shelf.id).join("-")]?.map((missing) => (
        <p key={missing.en} className="mt-3 border-t border-stone-200 pt-3 text-sm text-muted dark:border-stone-800">
          <T bn={missing.bn} en={missing.en} />
        </p>
      ))}
      {node.shelves.map((shelf) => (
        <ShelfBlock key={shelf.shelf.id} node={shelf} depth={depth + 1} folded={false} within={within} />
      ))}
    </>
  );
  const frame = `scroll-mt-28 border-l border-stone-200 pl-4 dark:border-stone-800 sm:scroll-mt-16 ${depth > 0 ? "mt-5" : "mt-6"}`;
  const size = depth > 0 ? "text-base text-muted" : "text-xl";
  if (folded)
    return (
      <details id={anchor} data-block="" className={frame}>
        <summary className={`cursor-pointer font-bengali ${size}`}>
          <span className="inline-flex flex-wrap items-baseline gap-x-4">
            {heading}
            <span className="text-sm text-muted">
              <T bn={`${toBnDigits(countOf(node))}টি গ্রন্থ`} en={`${countOf(node)} ${countOf(node) === 1 ? "work" : "works"}`} />
            </span>
          </span>
        </summary>
        {body}
      </details>
    );
  return (
    <section id={anchor} data-block="" className={frame}>
      <h3 className={`flex flex-wrap items-baseline gap-x-4 font-bengali font-normal ${size}`}>{heading}</h3>
      {body}
    </section>
  );
}

export default async function ShastraPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const view = viewOf((await searchParams).view);
  const groups = groupsOf(getWorks(), view);
  // Shelves fold where they'd repeat (a shelf's works can fall in two ages); in the tradition view they stand open.
  const folded = view !== "tradition";
  return (
    // প্রত্নশাস্ত্র's own page: the homepage's name and search at the top, the library sliding up under them.
    <>
      <Suspense>
        <NameSearch rows={[]} docked="shastra" />
      </Suspense>
      <div className="flex flex-1 flex-col [view-transition-name:face-panel]">
    <PageShell bn="গ্রন্থসূচি" en="Library">
      <Bilingual
        bn="পুরোনো গ্রন্থ, মূল ভাষায় আর অনুবাদে, পাশাপাশি পড়ার জন্য। প্রতিটি অনুচ্ছেদ বা শ্লোক সব সংস্করণে একসঙ্গে মেলানো।"
        en="Old texts in their original language and in translation, to read side by side. Each paragraph or verse lines up across every version."
        className="text-base text-stone-600 dark:text-stone-400"
      />
      <LifelineKey className="mt-6" />
      <ContentsIndex view={view} groups={groups.map((group) => ({ id: group.id, bn: group.title.bn, en: group.title.en, count: group.works.length }))} />
      {groups.map((group) => (
        <section key={group.id} id={`group-${group.id}`} data-block={group.id} className="mt-12 scroll-mt-28 sm:scroll-mt-16">
          <h2 className="flex items-baseline gap-3 border-b border-stone-300 pb-2 font-bengali text-2xl font-normal dark:border-stone-700">
            <a href={`#group-${group.id}`} className="hover:text-accent">
              <T bn={group.title.bn} en={group.title.en} />
            </a>
            <span className="text-sm text-muted">
              <T bn={`${toBnDigits(group.works.length)}টি গ্রন্থ`} en={`${group.works.length} ${group.works.length === 1 ? "work" : "works"}`} />
            </span>
          </h2>
          {arrange(group.works).flatMap((each) =>
            each.items.map((item) =>
              "shelf" in item ? (
                <ShelfBlock key={item.shelf.shelf.id} node={item.shelf} depth={0} folded={folded} within={folded ? `${group.id}-` : ""} />
              ) : (
                <ul key={item.works[0].slug} className="mt-6 space-y-4">
                  {item.works.map((work) => (
                    <WorkCard key={work.slug} work={work} onShelf={false} />
                  ))}
                </ul>
              )
            )
          )}
        </section>
      ))}
    </PageShell>
      </div>
    </>
  );
}
