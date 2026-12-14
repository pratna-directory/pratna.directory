import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import T from "@/components/i18n/T";
import CopyCitation from "@/components/krama/CopyCitation";
import Parallel from "@/components/krama/Parallel";
import ParallelToggle from "@/components/krama/ParallelToggle";
import SourceCard from "@/components/krama/SourceCard";
import { getDomain, getEpoch, getEvent, getKrama, getSource, neighbours, sourceLineOf } from "@/lib/krama/load";
import { kramaMetadata } from "@/lib/krama/meta";
import type { Bilingual, CompiledEvent, Source } from "@/lib/krama/types";
import { jsonForScript } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import UnderConstruction from "@/components/krama/UnderConstruction";
import { kramaShown } from "@/lib/krama/shown";

interface Props {
  params: Promise<{ id: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return getKrama().events.map((event) => ({ id: event.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = getEvent((await params).id);
  return kramaMetadata(event?.headline.bn, event ? `${event.date.display.en}: ${event.record.en}` : undefined);
}

const bn = (text: string) => <span className="font-bengali">{text}</span>;
const CHIP = "inline-flex h-8 items-center border border-stone-300 px-2.5 text-sm text-stone-600 transition-colors hover:text-accent dark:border-stone-700 dark:text-stone-400";

/** A section of the event, under a heading in the site's own faces (the display faces are the title's alone). */
function Part({ title, children }: { title: Bilingual; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="mb-4 border-b border-stone-300 pb-2 text-2xl font-normal dark:border-stone-700">
        <T bn={bn(title.bn)} en={title.en} />
      </h2>
      {children}
    </section>
  );
}

function structuredData(event: CompiledEvent, sources: Source[], url: string) {
  const iso = (point = event.date.start) =>
    point.year > 0 ? [String(point.year).padStart(4, "0"), point.month && String(point.month).padStart(2, "0"), point.day && String(point.day).padStart(2, "0")].filter(Boolean).join("-") : undefined;
  const start = iso();
  const end = event.date.end ? iso(event.date.end) : undefined;
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.headline.en,
    alternateName: event.headline.bn,
    description: event.record.en,
    url,
    ...(start && { startDate: start }),
    ...(end && { endDate: end }),
    keywords: event.tags.join(", "),
    subjectOf: sources.map((source) => ({ "@type": "CreativeWork", name: source.title.en, ...(source.url && { url: source.url }) })),
  };
}

/** One event: its record in both languages, what came of it, figures in dispute, its sources, and how to cite it. */
export default async function KramaEventPage({ params }: Props) {
  if (!(await kramaShown())) return <UnderConstruction />;
  const event = getEvent((await params).id);
  if (!event) notFound();
  const epoch = getEpoch(event.epochId);
  const domain = getDomain(event.domain);
  const sources = event.sources.map(getSource).filter((source): source is Source => Boolean(source));
  const { prev, next } = neighbours(event.id);
  const url = `${SITE_URL}/krama/event/${event.id}`;
  const citation: Bilingual = {
    bn: `“${event.headline.bn}।” প্রত্নক্রম। ${event.date.display.bn}। ${url}`,
    en: `“${event.headline.en}.” Pratnakrama (প্রত্নক্রম). ${event.date.display.en}. ${url}`,
  };

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(structuredData(event, sources, url)) }} />
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted">
        <Link href="/krama" className="hover:text-accent">
          <T bn="প্রত্নক্রম" en="Pratnakrama" />
        </Link>
        {epoch && (
          <>
            <span aria-hidden="true" className="mx-1.5">
              /
            </span>
            <Link href={`/krama/epoch/${epoch.id}`} className="hover:text-accent">
              <T bn={bn(epoch.title.bn)} en={epoch.title.en} />
            </Link>
          </>
        )}
      </nav>

      <header>
        <p className="text-base text-muted">
          <T bn={bn(event.date.display.bn)} en={event.date.display.en} />
        </p>
        {/* The headline, and with both languages on (ParallelToggle) its twin under it. */}
        <div className="parallel mt-1">
          <h1 lang="bn" className="lang-bn font-shokuntola text-4xl font-normal leading-snug">
            {event.headline.bn}
          </h1>
          <h1 lang="en" className="lang-en font-instrument text-4xl font-normal leading-tight">
            {event.headline.en}
          </h1>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {domain && (
            <Link href={`/krama/domain/${domain.id}`} className={CHIP}>
              <T bn={bn(domain.label.bn)} en={domain.label.en} />
            </Link>
          )}
          {epoch && (
            <Link href={`/krama/epoch/${epoch.id}`} className={CHIP}>
              <T bn={bn(epoch.title.bn)} en={epoch.title.en} />
            </Link>
          )}
          <span className="sm:ml-auto">
            <ParallelToggle />
          </span>
        </div>
      </header>

      <Part title={{ bn: "বিবরণ", en: "Record" }}>
        <Parallel text={event.record} className="text-lg leading-relaxed" />
        <div className="mt-4">
          <Parallel text={sourceLineOf(event)} className="text-sm text-muted" enClass="italic" />
        </div>
      </Part>

      {event.disputed && (
        <Part title={{ bn: `বিতর্কিত সংখ্যা: ${event.disputed.metric.bn}`, en: `Contested figures: ${event.disputed.metric.en}` }}>
          <p className="mb-3 text-sm text-muted">
            <T bn="উৎসভেদে সংখ্যা আলাদা। প্রতিটি তার উৎসসহ দেখানো হলো; কোনোটিকে সঠিক বলা হচ্ছে না।" en="The sources give different figures. Each is shown with its source; none is endorsed." />
          </p>
          <table className="w-full border border-stone-200 text-sm dark:border-stone-800">
            <thead>
              <tr className="text-left text-muted">
                <th className="border-b border-stone-200 px-3 py-2 font-normal dark:border-stone-800">
                  <T bn="উৎস" en="Source" />
                </th>
                <th className="border-b border-stone-200 px-3 py-2 font-normal dark:border-stone-800">
                  <T bn="সংখ্যা" en="Figure" />
                </th>
              </tr>
            </thead>
            <tbody>
              {event.disputed.claims.map((claim) => (
                <tr key={claim.source.en} className="border-b border-stone-200 last:border-0 dark:border-stone-800">
                  <td className="px-3 py-2 align-top">
                    <Parallel text={claim.source} as="span" />
                  </td>
                  <td className="px-3 py-2 align-top">
                    <Parallel text={claim.figure} as="span" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Part>
      )}

      {event.excerpt && (
        <Part title={{ bn: "মূল পাঠ থেকে", en: "Verbatim excerpt" }}>
          {event.excerpt.language && (
            <p className="mb-2 text-sm text-muted">
              <T bn={bn(event.excerpt.language.bn)} en={event.excerpt.language.en} />
            </p>
          )}
          <div className="border-l-2 border-accent pl-4">
            <Parallel text={event.excerpt.text} as="blockquote" className="leading-relaxed" enClass="italic" />
          </div>
        </Part>
      )}

      {event.outcomes && (
        <Part title={{ bn: "যা এর ফলে হলো", en: "Institutional outcomes" }}>
          <ol className="list-decimal space-y-2 pl-5">
            {event.outcomes.en.map((en, index) => (
              <li key={en}>
                <Parallel text={{ en, bn: event.outcomes!.bn[index] ?? "" }} as="span" />
              </li>
            ))}
          </ol>
        </Part>
      )}

      <Part title={sources.length > 1 ? { bn: "উৎস", en: "Sources" } : { bn: "মূল উৎস", en: "Primary source" }}>
        <div className="space-y-3">
          {sources.map((source) => (
            <SourceCard key={source.id} source={source} />
          ))}
        </div>
      </Part>

      <Part title={{ bn: "ট্যাগ", en: "Tags" }}>
        <ul className="flex flex-wrap gap-2">
          {event.tags.map((tag) => (
            <li key={tag}>
              <Link href={`/krama/tag/${tag}`} className={`${CHIP} font-mono text-xs`}>
                {tag}
              </Link>
            </li>
          ))}
        </ul>
      </Part>

      <Part title={{ bn: "উদ্ধৃত করুন", en: "Cite this record" }}>
        <CopyCitation citation={citation} />
        <p className="mt-4 text-sm text-muted">
          <T bn="কোনো ভুল, দুই ভাষার মধ্যে অমিল, বা আরও ভালো উৎস পেয়েছেন? " en="Found an error, a mismatch between the languages, or a better source? " />
          <Link href="/feedback" className="text-accent hover:underline">
            <T bn="জানান" en="Tell us" />
          </Link>
        </p>
      </Part>

      <nav aria-label="Previous and next" className="mt-12 grid grid-cols-1 gap-4 border-t border-stone-200 pt-6 dark:border-stone-800 sm:grid-cols-2">
        {prev ? (
          <Link href={`/krama/event/${prev.id}`} className="group">
            <span className="block text-sm text-muted">
              ← <T bn={bn(prev.date.display.bn)} en={prev.date.display.en} />
            </span>
            <span className="mt-1 block leading-snug group-hover:text-accent">
              <T bn={bn(prev.headline.bn)} en={prev.headline.en} />
            </span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={`/krama/event/${next.id}`} className="group sm:text-right">
            <span className="block text-sm text-muted">
              <T bn={bn(next.date.display.bn)} en={next.date.display.en} /> →
            </span>
            <span className="mt-1 block leading-snug group-hover:text-accent">
              <T bn={bn(next.headline.bn)} en={next.headline.en} />
            </span>
          </Link>
        )}
      </nav>
    </main>
  );
}
