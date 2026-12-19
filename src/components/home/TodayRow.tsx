import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import AncientGlyph from "@/components/brand/AncientGlyph";
import T from "@/components/i18n/T";
import ScriptText from "@/components/typography/ScriptText";
import MoonPhase from "./MoonPhase";
import { PILLARS, type Pillar } from "@/lib/site";
import type { MoonDay } from "@/lib/moonData";
import type { today } from "@/lib/today";
import { siteScript } from "@/lib/unicode/fonts";
import type { ISO15924ScriptCode, ISO639LanguageCode } from "@/types/pratnakosha";

const bn = (text: string) => <span className="font-bengali">{text}</span>;
const codePoint = (cp: number) => `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;
const RULE = "border-stone-200 dark:border-stone-800";
/**
 * The day's dates in two runs: the weekday with the Bengali and Gregorian dates, then the Hebrew and Hijri. On small
 * screens each run is a line of its own, beside a larger আজ; from lg they make one line. No date breaks across lines.
 */
function dayLine(civil: string[], religious: string[]) {
  const run = (parts: string[], first: string) =>
    parts.map((part, index) => (
      <Fragment key={part}>
        {index === 0 ? "" : index === 1 ? first : " · "}
        <span className="whitespace-nowrap">{part}</span>
      </Fragment>
    ));
  return (
    <>
      <span className="block lg:inline">{run(civil, ", ")}</span>
      <span className="block lg:inline">
        <span className="hidden lg:inline"> · </span>
        {run(religious, " · ")}
      </span>
    </>
  );
}
const MORE = "mt-5 self-start text-sm text-accent underline decoration-1 underline-offset-4";

/** The mark a pillar still being built carries: outlined in the accent, which a fixed red clashed with in both themes. */
function BuildingMark() {
  return (
    <span className="inline-flex h-6 shrink-0 items-center border border-accent px-2 text-xs text-accent">
      <T bn="তৈরি হচ্ছে" en="Being built" />
    </span>
  );
}

/**
 * One pillar's column: its name, leading to its home, over what it gives today. `kind` says what that is (শ্লোক, নাম…);
 * a pillar still being built says so instead.
 */
function Column({ pillar, kind, className, children }: { pillar: Pillar; kind: { bn: string; en: string }; className: string; children?: ReactNode }) {
  const { bn: name, en, home, open } = PILLARS[pillar];
  return (
    <article className={`flex flex-col py-6 ${RULE} ${className}`}>
      <header className="flex items-center justify-between gap-3">
        <Link href={home} className="text-lg text-accent hover:underline hover:decoration-1 hover:underline-offset-4">
          <T bn={bn(name)} en={en} />
        </Link>
        {open ? (
          <span className="text-xs text-muted">
            <T bn={bn(kind.bn)} en={kind.en} />
          </span>
        ) : (
          <BuildingMark />
        )}
      </header>
      {children && <div className="mt-5 flex flex-1 flex-col">{children}</div>}
    </article>
  );
}

/**
 * The homepage's day, as an almanac's row: the date, in the Bengali calendar, the Gregorian, the Hebrew and the Hijri, then the four pillars
 * side by side, each with its pick of the day (src/lib/today.ts): a verse from প্রত্নশাস্ত্র, which leads, a name from
 * প্রত্নকোষ, an event on this date from প্রত্নক্রম once it's open, and a character for প্রত্নলিপি.
 */
export default function TodayRow({ date, name, verse, event, character, moon }: ReturnType<typeof today> & { moon: MoonDay }) {
  const { weekday, bangla, gregorian, hebrew, hijri } = date;
  return (
    <section aria-labelledby="today" className="mx-auto w-full max-w-6xl">
      <header className="flex items-center gap-x-2.5 border-b border-stone-300 pb-3 dark:border-stone-700 sm:gap-x-4 lg:items-baseline">
        {/* As tall as the dates' two lines beside it on small screens; on one line from lg. */}
        <h2 id="today" className="shrink-0 text-[2.25rem] font-normal leading-none text-accent sm:text-[2.75rem] lg:text-2xl">
          <T bn={bn("আজ")} en="Today" />
        </h2>
        <p className="text-[11px] text-muted min-[375px]:text-xs sm:text-sm">
          <T
            bn={<span className="font-bengali">{dayLine([weekday.bn, bangla.bn, gregorian.bn], [hebrew.bn, hijri.bn])}</span>}
            en={dayLine([weekday.en, gregorian.en, bangla.en], [hebrew.en, hijri.en])}
          />
        </p>
        <MoonPhase day={moon} />
      </header>

      <div className="grid md:grid-cols-3 lg:grid-cols-[2.2fr_1fr_1fr_1fr]">
        <Column pillar="shastra" kind={{ bn: "শ্লোক", en: "Verse" }} className="md:col-span-3 lg:col-span-1 lg:pr-8">
          {verse && (
            <>
              <div dir={verse.original.dir} className={verse.original.dir === "rtl" ? "text-right" : undefined}>
                <ScriptText
                  text={verse.original.text}
                  lang={verse.original.lang as ISO639LanguageCode}
                  script={verse.original.script as ISO15924ScriptCode}
                  size="2xl"
                  className="whitespace-pre-line"
                />
              </div>
              {(verse.bn || verse.en) && (
                <p className="mt-4 whitespace-pre-line leading-relaxed text-stone-700 dark:text-stone-300">
                  <T bn={bn((verse.bn ?? verse.en)!)} en={(verse.en ?? verse.bn)!} />
                </p>
              )}
              <Link href={verse.href} className={MORE}>
                <T bn={bn(verse.cite.bn)} en={verse.cite.en} />
              </Link>
            </>
          )}
        </Column>

        <Column pillar="kosha" kind={{ bn: "নাম", en: "Name" }} className="border-t md:pr-5 lg:border-l lg:border-t-0 lg:px-6">
          {name && (
            <>
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-bengali text-5xl leading-snug text-accent">{name.bn}</span>
                <span className="italic text-stone-600 dark:text-stone-400">{name.latin}</span>
              </p>
              <p className="mt-2 flex-1 text-sm leading-relaxed">
                <T bn={bn(name.glossBn)} en={name.glossEn} />
              </p>
              <Link href={`/entry/${name.slug}`} className={MORE}>
                <T bn="ভুক্তিটি পড়ুন" en="Read the entry" />
              </Link>
            </>
          )}
        </Column>

        <Column pillar="krama" kind={{ bn: "ঘটনা", en: "Event" }} className="border-t md:border-l md:px-5 lg:border-t-0 lg:px-6">
          {event ? (
            <>
              <p className="text-sm text-muted">
                <T bn={bn(event.date.display.bn)} en={event.date.display.en} />
              </p>
              <p className="mt-1 flex-1 text-lg leading-snug">
                <T bn={bn(event.headline.bn)} en={event.headline.en} />
              </p>
              <Link href={`/krama/event/${event.id}`} className={MORE}>
                <T bn="ঘটনাটি পড়ুন" en="Read the record" />
              </Link>
            </>
          ) : (
            // Closed, the under-construction page's sign: 古 upside down, and what will stand here.
            <>
              <div className="flex flex-1 items-center justify-center py-4 text-accent opacity-40">
                <AncientGlyph size={72} className="rotate-180" />
              </div>
              <p className="text-sm leading-relaxed text-muted">
                <T
                  bn={bn(`ইতিহাসে ${date.dayMonth.bn} কী ঘটেছিল, শিগগিরই এখানে দেখা যাবে।`)}
                  en={`What happened on ${date.dayMonth.en} in history: here soon.`}
                />
              </p>
            </>
          )}
        </Column>

        <Column pillar="lipi" kind={{ bn: "অক্ষর", en: "Character" }} className="border-t md:border-l md:pl-5 lg:border-t-0 lg:pl-6">
          {character && (
            <>
              <ScriptText
                text={character.char}
                script={siteScript(character.unicodeScript) as ISO15924ScriptCode}
                // Room above the line: some fonts draw far over theirs (Noto Serif Tibetan's ༀ, 0.47em over a line
                // this tall), which ran into the heading.
                className="text-accent [&>bdi]:pt-[0.55em] [&>bdi]:text-[5.5rem] [&>bdi]:!leading-[1.3]"
              />
              <p className="mt-4 font-mono text-xs text-muted">{codePoint(character.cp)}</p>
              <p className="mt-1 break-words text-sm">{character.name}</p>
              <p className="mt-1 flex-1 text-sm text-muted">
                <T bn={bn(`${character.script.bn} লিপি`)} en={`${character.script.en} script`} />
              </p>
              <Link href={`/unicode/${codePoint(character.cp)}`} className={MORE}>
                <T bn="ইউনিকোডে দেখুন" en="See it in Unicode" />
              </Link>
            </>
          )}
        </Column>
      </div>
    </section>
  );
}
