import { Fragment } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronDown } from "lucide-react";
import T from "@/components/i18n/T";
import KhilaTag from "@/components/shastra/KhilaTag";
import ShelfTrail from "@/components/shastra/ShelfTrail";
import JumpBar from "@/components/shastra/JumpBar";
import { toBnDigits } from "@/lib/format";
import { getScriptProfile } from "@/lib/scripts/registry";
import { onDemandFor } from "@/lib/fonts/onDemand";
import type { ISO15924ScriptCode } from "@/types/pratnakosha";
import ShastraReader from "@/components/shastra/ShastraReader";
import { chapterHref, chapterNavLabel, getChapter, getWork, neighbours } from "@/lib/shastra/load";
import { shastraOpenGraph } from "@/lib/seo";
import type { ShastraChapterRef, ShastraParallel, ShastraWork } from "@/lib/shastra/types";

interface Props {
  params: Promise<{ work: string; ref: string[] }>;
}

// Thousands of chapters, so none is built ahead: each is rendered the first time it's opened, then kept and
// served as a static page. Pre-building them all made every deployment some 300 MB larger. Its text reaches the
// server through outputFileTracingIncludes in next.config.ts.
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { work: slug, ref } = await params;
  const work = getWork(slug);
  const chapter = work && getChapter(work, ref);
  // A one-page work's page is named as the work (Suhṛllekha), not "Suhṛllekha, Suhṛllekha · Suhṛllekha"; a heading that
  // starts with its section's name (চর্যা ২৪ · কাহ্নুপাদ) isn't given the section again.
  const parts = chapter
    ? [chapter.label.bn.startsWith(chapter.section.bn) ? "" : chapter.section.bn, chapter.label.bn].filter((part, at, all) => part && part !== work.title.bn && all.indexOf(part) === at)
    : [];
  const title = chapter ? `${parts.length ? `${work.title.bn}, ${parts.join(" · ")}` : work.title.bn} — প্রত্নশাস্ত্র` : "প্রত্নশাস্ত্র";
  // A chapter shows its work's card when linked.
  return { title, robots: { index: false, follow: false }, ...(work ? shastraOpenGraph(work.slug, work.title.bn) : {}) };
}

function Step({ work, chapter, direction }: { work: ShastraWork; chapter?: ShastraChapterRef; direction: "previous" | "next" }) {
  if (!chapter) return <span />;
  const label = chapterNavLabel(work, chapter);
  return (
    <Link href={chapterHref(work, chapter.ref)} className={`hover:text-accent ${direction === "next" ? "text-right" : ""}`}>
      {direction === "previous" ? "‹ " : ""}
      <T bn={label.bn} en={label.en} />
      {direction === "next" ? " ›" : ""}
    </Link>
  );
}

/** One chapter, with every version side by side. */
/** The same passage in another work: a chapter of the Septuagint in the Tanakh's Hebrew, and back. */
function ParallelLine({ parallel }: { parallel: ShastraParallel }) {
  return (
    <p className="mt-2 text-sm text-muted">
      <T bn={`${parallel.lead.bn}: ${parallel.title.bn}, `} en={`${parallel.lead.en}: ${parallel.title.en}, `} />
      {parallel.chapters.map((each, index) => (
        <Fragment key={each.ref.join("/")}>
          {index > 0 && " · "}
          <Link href={`/shastra/${parallel.work}/${each.ref.join("/")}`} className="text-accent underline decoration-1 underline-offset-2">
            <T bn={each.label.bn} en={each.label.en} />
          </Link>
        </Fragment>
      ))}
    </p>
  );
}

/**
 * A chapter's parallels. A few stand open; more (Genesis has six works, the Dead Sea Scrolls' line alone eight copies)
 * fold into one line that opens them, since on a phone they pushed the text itself off the first screen.
 */
function Parallels({ parallels }: { parallels: ShastraParallel[] }) {
  const links = parallels.reduce((sum, parallel) => sum + parallel.chapters.length, 0);
  if (parallels.length <= 2 && links <= 3) return parallels.map((parallel) => <ParallelLine key={parallel.work} parallel={parallel} />);
  return (
    <details className="group mt-2">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-sm text-muted hover:text-accent [&::-webkit-details-marker]:hidden">
        <T bn={`অন্য গ্রন্থে মিলিয়ে পড়ুন (${toBnDigits(parallels.length)})`} en={`Read alongside other texts (${parallels.length})`} />
        <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
      </summary>
      {parallels.map((parallel) => (
        <ParallelLine key={parallel.work} parallel={parallel} />
      ))}
    </details>
  );
}

export default async function ChapterPage({ params }: Props) {
  const { work: slug, ref } = await params;
  const work = getWork(slug);
  const chapter = work && getChapter(work, ref);
  if (!work || !chapter) notFound();
  const { previous, next } = neighbours(work, ref);
  // Paragraphs of numbered chapters are cited as Part.Chapter.Paragraph; introductions and front matter by
  // paragraph alone, since the page already says which they are. A chapter can name its own prefix, as the
  // Sāmaveda's do (SV 1.194, numbered through each part).
  const own = chapter.cite ?? (ref.every((part) => /^\d+$/.test(part)) ? ref.join(".") : "");
  const cite = typeof own === "string" ? { bn: toBnDigits(own), en: own } : own;
  // A khila the work carries after its own text, such as the Harivaṃśa after the Mahābhārata.
  const khila = work.khila?.find((each) => each.sections.includes(chapter.ref[0]));
  // The part of the work the chapter is in, for the jump bar.
  const section = work.sections.find((each) => each.chapters.some((each) => each.ref.join("/") === ref.join("/")));
  // Only the versions this chapter has: a khila comes from its own edition, without the work's other versions.
  // A version in a hand of its own on this page (a Middle Babylonian tablet's cuneiform) takes that hand's font.
  const versions = work.versions
    .filter((version) => chapter.segments.some((segment) => segment[version.id] || (version.standIn?.always && segment[version.standIn.id])))
    .map((version) => (chapter.fonts?.[version.id] ? { ...version, font: chapter.fonts[version.id] } : version));
  const headingProfile = chapter.heading ? getScriptProfile(chapter.heading.script as ISO15924ScriptCode) : null;
  const headingFont = headingProfile ? onDemandFor(headingProfile.code, chapter?.heading?.font) : undefined;
  const steps = (
    <nav className="flex items-center justify-between gap-4 text-sm text-muted">
      <Step work={work} chapter={previous} direction="previous" />
      <Step work={work} chapter={next} direction="next" />
    </nav>
  );

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <p className="text-sm text-muted">
        <ShelfTrail shelf={work.shelf} />
        {" › "}
        <Link href={`/shastra/${work.slug}#contents`} className="hover:text-accent">
          <T bn={work.title.bn} en={work.title.en} />
        </Link>
        {chapter.section.en !== work.title.en && (
          <>
            {" › "}
            <T bn={chapter.section.bn} en={chapter.section.en} />
          </>
        )}
        {/* The divisions above the chapter in its book (Mūlapaṇṇāsa › Opammavagga), less one named as the chapter is. */}
        {chapter.levels
          ?.filter((level) => level.en !== chapter.label.en.replace(/\s*\(\d+\)$/, ""))
          .map((level) => (
            <span key={level.en}>
              {" › "}
              <T bn={level.bn} en={level.en} />
            </span>
          ))}
      </p>
      {/* On wide screens the jump menus and the previous and next chapters share a line; on phones the latter go under the title. */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
        <JumpBar work={work.slug} current={ref.join("/")} section={section?.id ?? ""} label={chapter.label} sectionLabel={chapter.section} />
        <div className="hidden min-w-[18rem] md:block">{steps}</div>
      </div>
      {khila && (
        <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-l-2 border-dashed border-accent pl-3 text-accent">
          <KhilaTag />
          <span className="font-bengali text-lg">
            <T bn={khila.title.bn} en={khila.title.en} />
          </span>
          <span className="w-full text-sm text-muted">
            <T bn="মূল গ্রন্থের পরিশিষ্ট, পরে যুক্ত" en="A supplement to the work, added later" />
          </span>
        </p>
      )}
      {chapter.within && (
        // A chapter of a text inside the work, such as the Gītā in the Mahābhārata: named as that text's chapter.
        <p className="mt-4 border-l-2 border-accent pl-3 text-accent">
          <span className="font-bengali text-lg">
            <T
              bn={`${chapter.within.title.bn} · অধ্যায় ${toBnDigits(chapter.within.number)}`}
              en={`${chapter.within.title.en} · Chapter ${chapter.within.number}`}
            />
          </span>
          {chapter.within.name && (
            <span className="block text-sm">
              <T bn={chapter.within.name.bn} en={chapter.within.name.en} />
            </span>
          )}
        </p>
      )}
      <h1 className="mt-2 font-bengali text-3xl font-normal">
        <T bn={chapter.label.bn} en={chapter.label.en} />
      </h1>
      {chapter.heading && (
        // The chapter's own name in its original language, such as a sūra's, with what it means.
        <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
          <span lang={chapter.heading.lang} dir={headingProfile?.direction} className={`${headingProfile?.cssClass ?? ""} text-2xl`} style={headingFont && { fontFamily: headingFont.fontFamily }}>
            {headingFont && <link rel="stylesheet" href={headingFont.stylesheet} precedence="default" />}
            {chapter.heading.text}
          </span>
          {chapter.heading.gloss && (
            <span className="text-sm text-muted">
              <T bn={chapter.heading.gloss.bn} en={chapter.heading.gloss.en} />
            </span>
          )}
        </p>
      )}
      {chapter.facts && (
        // Facts about the chapter, such as a sūkta's seer, deity and metre.
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          {chapter.facts.map((fact) => (
            <Fragment key={fact.label.en}>
              <dt className="text-muted">
                <T bn={fact.label.bn} en={fact.label.en} />
              </dt>
              <dd>
                <T bn={fact.value.bn} en={fact.value.en} />
              </dd>
            </Fragment>
          ))}
        </dl>
      )}
      {chapter.parallels && <Parallels parallels={chapter.parallels} />}
      <div className="mt-3 md:hidden">{steps}</div>
      <div className="mt-6">
        <ShastraReader
          workSlug={work.slug}
          title={work.title}
          versions={versions}
          segments={chapter.segments}
          numbers={chapter.numbers}
          kinds={chapter.kinds}
          variants={chapter.variants}
          titles={chapter.titles}
          pages={chapter.pages}
          cite={cite}
        />
      </div>
      <div className="mt-8">{steps}</div>
    </main>
  );
}
