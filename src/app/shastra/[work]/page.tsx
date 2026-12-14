import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import T from "@/components/i18n/T";
import { Bilingual, Section } from "@/components/entry/Section";
import { getScriptProfile } from "@/lib/scripts/registry";
import { onDemandFor } from "@/lib/fonts/onDemand";
import WorkContents, { type ContentsSection } from "@/components/shastra/WorkContents";
import { chapterHref, getWork, getWorks } from "@/lib/shastra/load";
import { contentsList } from "@/lib/shastra/contents";
import type { Bilingual as BilingualText, ShastraChapterRef, ShastraSection } from "@/lib/shastra/types";
import KhilaTag from "@/components/shastra/KhilaTag";
import ContentsViews from "@/components/shastra/ContentsViews";
import ShelfTrail from "@/components/shastra/ShelfTrail";
import ShastraSearchBar from "@/components/shastra/ShastraSearchBar";
import { codeOfWork } from "@/lib/shastra/search-codes";
import { shastraOpenGraph } from "@/lib/seo";
import type { ISO15924ScriptCode } from "@/types/pratnakosha";

interface Props {
  params: Promise<{ work: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return getWorks().map((work) => ({ work: work.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const work = getWork((await params).work);
  return {
    title: `${work?.title.bn ?? "প্রত্নশাস্ত্র"} — প্রত্নশাস্ত্র`,
    robots: { index: false, follow: false },
    ...(work ? shastraOpenGraph(work.slug, work.title.bn) : {}),
  };
}

/** A work: its titles, what it is, its versions and where they come from, and its contents. */
export default async function WorkPage({ params }: Props) {
  const work = getWork((await params).work);
  if (!work) notFound();
  const khilaSections = new Set(work.khila?.flatMap((khila) => khila.sections) ?? []);
  const main = work.sections.filter((section) => !khilaSections.has(section.id));
  const countOf = (sections: ShastraSection[]) => sections.reduce((sum, section) => sum + section.chapters.length, 0);
  // A short work's lists come with the page; a long one's (the Tipiṭaka's) are fetched as each section is opened.
  const inline = countOf(work.sections) <= 1000;
  const contentsOf = (section: ShastraSection): ContentsSection => {
    // A numbered chapter's address ends in its number, after the same prefix as its section's other numbered
    // chapters: the section's id, or nothing in a work of one level (/shastra/yajurveda-kanva/1). Anything
    // else is listed by name.
    const endsInNumber = (chapter: ShastraChapterRef) => Boolean(chapter.number) && chapter.ref.at(-1) === String(chapter.number);
    const prefix = section.chapters.find(endsInNumber)?.ref.slice(0, -1).join("/") ?? section.id;
    const isNumbered = (chapter: ShastraChapterRef) => endsInNumber(chapter) && chapter.ref.slice(0, -1).join("/") === prefix;
    return {
      id: section.id,
      title: section.title,
      group: section.group,
      subgroup: section.subgroup,
      ...(section.original
        ? (() => {
            const profile = getScriptProfile(section.original.script as ISO15924ScriptCode);
            return { original: { text: section.original.text, lang: section.original.lang, dir: profile.direction, cssClass: profile.cssClass, font: onDemandFor(profile.code) } };
          })()
        : {}),
      ...(section.list
        ? {
            named: [],
            numbers: [],
            ...(inline ? { list: contentsList(work, section) } : { listFrom: `/api/shastra/contents/${work.slug}/${section.id}`, listCount: section.chapters.length }),
          }
        : {
            named: section.chapters.filter((chapter) => !isNumbered(chapter)).map((chapter): [string, BilingualText] => [chapterHref(work, chapter.ref), chapter.label]),
            numbers: section.chapters.filter(isNumbered).map((chapter) => chapter.number!),
            // The page numbers under their divisions (a tractate's perakim): a page where the next one begins partway
            // down stands under both, and under the next links to where it begins.
            ...(section.parts?.length
              ? {
                  parts: section.parts.map((part, index) => {
                    const next = section.parts![index + 1];
                    const last = next ? (next.row ? next.from : next.from - 1) : Infinity;
                    return {
                      title: part.title,
                      numbers: section.chapters.filter(isNumbered).map((chapter) => chapter.number!).filter((number) => number >= part.from && number <= last),
                      ...(part.row ? { first: `#p${part.row}` } : {}),
                    };
                  }),
                }
              : {}),
          }),
      marked: Object.fromEntries(section.chapters.filter((chapter) => isNumbered(chapter) && chapter.within).map((chapter) => [chapter.number!, chapter.within!])),
      base: [`/shastra/${work.slug}`, prefix].filter(Boolean).join("/"),
    };
  };
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
      <p className="text-sm text-muted">
        <ShelfTrail shelf={work.shelf} />
      </p>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-5 gap-y-2">
        {work.originalTitles.map((title) => {
          const profile = getScriptProfile(title.script as ISO15924ScriptCode);
          const font = onDemandFor(profile.code, title.font);
          // A Sanskrit title in Bengali script is already the Bengali heading below, so it shows in English mode only.
          return (
            <span key={title.text} className={`inline-flex flex-col ${title.script === "Beng" ? "lang-en" : ""}`}>
              <span lang={title.lang} dir={profile.direction} className={`${profile.cssClass} text-3xl`} style={font && { fontFamily: font.fontFamily }}>
                {font && <link rel="stylesheet" href={font.stylesheet} precedence="default" />}
                {title.text}
              </span>
              <span className="text-xs text-muted">
                <T bn={title.label.bn} en={title.label.en} />
              </span>
            </span>
          );
        })}
      </div>
      <h1 className="mt-4 font-bengali text-4xl font-normal leading-snug">
        <T bn={work.title.bn} en={work.title.en} />
      </h1>
      <p className="mt-1 text-muted">
        <T bn={`${work.author.bn} · ${work.date.bn}`} en={`${work.author.en} · ${work.date.en}`} />
      </p>
      <div className="mt-4">
        <Bilingual bn={work.about.bn} en={work.about.en} className="text-base" />
      </div>
      {/* Starts with the book's code, so it searches this book; take the code out to search them all. */}
      {codeOfWork(work.slug) && (
        <div className="mt-6">
          <ShastraSearchBar initial={`/${codeOfWork(work.slug)} `} />
        </div>
      )}

      {Boolean(work.inner?.length || work.khila?.length) && (
        <Section id="within" bn="এর ভেতরের গ্রন্থ" en="Texts within it">
          <ul className="space-y-4">
            {work.inner?.map((inner) => (
              <li key={inner.id} className="border-l-2 border-accent pl-4">
                <Link href={chapterHref(work, inner.from)} className="font-bengali text-xl text-accent hover:underline">
                  <T bn={inner.title.bn} en={inner.title.en} />
                </Link>
                <p className="mt-1 text-sm text-muted">
                  <T bn={inner.about.bn} en={inner.about.en} />
                </p>
              </li>
            ))}
            {work.khila?.map((khila) => {
              const first = work.sections.find((section) => khila.sections.includes(section.id))?.chapters[0];
              return (
                <li key={khila.title.en} className="border-l-2 border-dashed border-accent pl-4">
                  <KhilaTag className="mr-2 align-middle" />
                  {first ? (
                    <Link href={chapterHref(work, first.ref)} className="font-bengali text-xl text-accent hover:underline">
                      <T bn={khila.title.bn} en={khila.title.en} />
                    </Link>
                  ) : null}
                  <p className="mt-1 text-sm text-muted">
                    <T bn={khila.about.bn} en={khila.about.en} />
                  </p>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      <Section id="versions" bn="সংস্করণ" en="Versions">
        <ul className="divide-y divide-stone-200 text-sm dark:divide-stone-800">
          {work.versions.map((version) => (
            <li key={version.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
              <span>
                <T bn={version.label.bn} en={version.label.en} />
                <span className="text-muted">
                  {" · "}
                  <T bn={version.edition.bn} en={version.edition.en} />
                </span>
              </span>
              <span className="text-xs text-muted">
                <T bn={version.license.bn} en={version.license.en} />
                {/* A printed book with no copy online has no link. */}
                {version.source && (
                  <>
                    {" · "}
                    <a href={version.source} className="underline decoration-1 underline-offset-2 hover:text-accent" rel="noreferrer">
                      <T bn="উৎস" en="Source" />
                    </a>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="contents" bn="সূচিপত্র" en="Contents">
        {/* A work with a printed edition's pages (the Zohar's dafs) can be gone through by them too. */}
        {work.pages ? (
          <ContentsViews
            views={[
              { title: work.pages.sectionsTitle, contents: <WorkContents openAll={countOf(main) <= 200} sections={main.map(contentsOf)} /> },
              {
                title: work.pages.title,
                contents: (
                  <WorkContents
                    openAll={false}
                    sections={work.pages.volumes.map((volume) => ({
                      id: volume.id,
                      title: volume.title,
                      named: [],
                      numbers: [],
                      pages: volume.pages.map((page) => ({ number: page.number, href: `${chapterHref(work, page.ref)}#p${page.row}` })),
                      base: `/shastra/${work.slug}`,
                    }))}
                  />
                ),
              },
            ]}
          />
        ) : (
          <WorkContents openAll={countOf(main) <= 200} sections={main.map(contentsOf)} />
        )}
        {/* Each khila after the work's own text, set apart and labelled. */}
        {work.khila?.map((khila) => {
          const sections = work.sections.filter((section) => khila.sections.includes(section.id));
          return (
            <div key={khila.title.en} className="mt-8 border-l-2 border-dashed border-accent pl-4">
              <p className="mb-3 flex flex-wrap items-baseline gap-x-3 text-accent">
                <KhilaTag />
                <span className="font-bengali text-xl">
                  <T bn={khila.title.bn} en={khila.title.en} />
                </span>
              </p>
              {/* Open only where the work's own contents are: a short khila of a long work starts closed with them. */}
              <WorkContents openAll={countOf(main) <= 200 && countOf(sections) <= 200} sections={sections.map(contentsOf)} />
            </div>
          );
        })}
      </Section>
    </main>
  );
}
