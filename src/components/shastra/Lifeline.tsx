import type { CSSProperties, ReactNode } from "react";
import T from "@/components/i18n/T";
import { toBnDigits } from "@/lib/format";
import { IMMEMORIAL, LINE_END, LINE_START, type Lifeline as Life } from "@/lib/shastra/lifelines";

/** Where a year falls on the line, as a share of its width. */
const at = (year: number) => ((year - LINE_START) / (LINE_END - LINE_START)) * 100;
const percent = (share: number) => `${share.toFixed(2)}%`;
/** The line's thousands, marked faintly; the era's turn a little more. */
const TICKS = [-3000, -2000, -1000, 0, 1000, 2000];

const bnYear = (year: number) => (year < 0 ? `খ্রিস্টপূর্ব ${toBnDigits(-year)}` : `${toBnDigits(year)} খ্রিস্টাব্দ`);
const enYear = (year: number) => (year < 0 ? `${-year} BCE` : `${year} CE`);
function bnSpan(from: number, to: number) {
  if (from === to) return bnYear(from);
  if (to < 0) return `খ্রিস্টপূর্ব ${toBnDigits(-from)}–${toBnDigits(-to)}`;
  if (from > 0) return `${toBnDigits(from)}–${toBnDigits(to)} খ্রিস্টাব্দ`;
  return `${bnYear(from)} – ${bnYear(to)}`;
}
function enSpan(from: number, to: number) {
  if (from === to) return enYear(from);
  if (to < 0) return `${-from}–${-to} BCE`;
  if (from > 0) return `${from}–${to} CE`;
  return `${enYear(from)} – ${enYear(to)}`;
}

/** The lifeline in words, for its tooltip and for screen readers. */
function describe({ tradition, from, to = from, written }: Life) {
  const bn = [
    tradition === IMMEMORIAL ? "ঐতিহ্যে অনাদি" : tradition !== undefined ? `ঐতিহ্যে ${bnYear(tradition)}` : "",
    `রচনা ${bnSpan(from, to)}`,
    written !== undefined ? `লিখিত রূপ ${bnYear(written)}` : "",
  ];
  const en = [
    tradition === IMMEMORIAL ? "timeless by tradition" : tradition !== undefined ? `by tradition ${enYear(tradition)}` : "",
    `composed ${enSpan(from, to)}`,
    written !== undefined ? `in writing by ${enYear(written)}` : "",
  ];
  return { bn: bn.filter(Boolean).join(" · "), en: en.filter(Boolean).join(" · ") };
}

const MIDDLE = "absolute top-1/2 -translate-y-1/2";
/** The tradition's dots, over the ground so the line under them doesn't fill the gaps. */
const DOTS: CSSProperties = {
  backgroundColor: "var(--color-ground)",
  backgroundImage: "repeating-linear-gradient(to right, currentColor 0 2px, transparent 2px 5px)",
};

/** The bare line, its ticks, and whatever's drawn on it. */
function Line({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return (
    <div className={`relative h-3 ${className}`}>
      <div className={`${MIDDLE} inset-x-0 h-px bg-stone-300 dark:bg-stone-700`} />
      {TICKS.map((year) => (
        <div
          key={year}
          className={`${MIDDLE} w-px bg-stone-300 dark:bg-stone-700 ${year === 0 ? "h-2.5" : "h-1.5"}`}
          style={{ left: percent(at(year)) }}
        />
      ))}
      {children}
    </div>
  );
}

/**
 * A work's lifeline (আয়ুরেখা) on the library's card, from 3500 BCE to now: tradition dotted (fading out at the left when
 * it's timeless or older than the line), composition solid (a point for a single year), and the earliest it's
 * known in writing as a grey diamond, joined to the composition by a thin line when that's much later.
 */
export default function Lifeline({ life, className = "" }: { life: Life; className?: string }) {
  const { tradition, from, to = from, written } = life;
  const words = describe(life);
  return (
    <div className={`relative ${className}`}>
      <Line>
        {tradition !== undefined && (
          <div
            className={`${MIDDLE} h-px text-accent opacity-60`}
            style={{
              ...DOTS,
              left: percent(tradition === IMMEMORIAL ? 0 : at(tradition)),
              width: percent(at(from) - (tradition === IMMEMORIAL ? 0 : at(tradition))),
              ...(tradition === IMMEMORIAL && {
                maskImage: "linear-gradient(to right, transparent, #000 70%)",
                WebkitMaskImage: "linear-gradient(to right, transparent, #000 70%)",
              }),
            }}
          />
        )}
        {written !== undefined && (
          <div className={`${MIDDLE} h-px bg-stone-500`} style={{ left: percent(at(to)), width: percent(at(written) - at(to)) }} />
        )}
        {from === to ? (
          <div className={`${MIDDLE} h-2 w-2 -translate-x-1/2 rounded-full bg-accent`} style={{ left: percent(at(from)) }} />
        ) : (
          <div className={`${MIDDLE} h-[5px] bg-accent`} style={{ left: percent(at(from)), width: `max(3px, ${percent(at(to) - at(from))})` }} />
        )}
        {written !== undefined && (
          <div
            className={`${MIDDLE} h-2 w-2 -translate-x-1/2 rotate-45 border border-[var(--color-ground)] bg-stone-500`}
            style={{ left: percent(at(written)) }}
          />
        )}
      </Line>
      {/* The tooltip, in the reader's language, and the same for screen readers. */}
      <span className="lang-bn absolute inset-0" title={words.bn} />
      <span className="lang-en absolute inset-0" title={words.en} />
      <span className="sr-only">
        <T bn={`আয়ুরেখা: ${words.bn}`} en={`Lifeline: ${words.en}`} />
      </span>
    </div>
  );
}

/** One mark of the key, drawn as on the line, with its name. */
function Mark({ children, bn, en }: { children: ReactNode; bn: string; en: string }) {
  return (
    <li className="inline-flex items-center gap-2">
      <span className="relative inline-flex h-3 w-8 shrink-0 items-center">{children}</span>
      <T bn={bn} en={en} />
    </li>
  );
}

/** The library's key to the lifelines: the line's ends, and what each mark on it means. */
export function LifelineKey({ className = "" }: { className?: string }) {
  return (
    <figure className={`text-sm text-stone-600 dark:text-stone-400 ${className}`}>
      <figcaption>
        <span className="font-bengali text-accent lang-bn">আয়ুরেখা</span>
        <span className="text-accent lang-en">Lifeline</span>
        <T
          bn=": প্রতিটি গ্রন্থের নিচের রেখাটি খ্রিস্টপূর্ব ৩৫০০ থেকে আজ পর্যন্ত। রেখার ওপর কার্সর রাখলে সাল দেখা যায়।"
          en=": the line under each work runs from 3500 BCE to now. Hover over it for the years."
        />
      </figcaption>
      <Line className="mt-3" />
      <div className="relative mt-1 h-4 text-xs text-muted" aria-hidden="true">
        <span className="absolute left-0">
          <T bn="খ্রিস্টপূর্ব ৩৫০০" en="3500 BCE" />
        </span>
        <span className="absolute -translate-x-1/2" style={{ left: percent(at(0)) }}>
          <T bn="খ্রিস্টাব্দের শুরু" en="1 CE" />
        </span>
        <span className="absolute right-0">
          <T bn="আজ" en="Now" />
        </span>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        <Mark bn="ঐতিহ্যে যত পুরোনো" en="As old as tradition holds">
          <span className="h-px w-full text-accent opacity-60" style={DOTS} />
        </Mark>
        <Mark bn="রচনাকাল" en="Composed">
          <span className="h-[5px] w-full bg-accent" />
        </Mark>
        <Mark bn="এক বছরে" en="In one year">
          <span className="mx-auto h-2 w-2 rounded-full bg-accent" />
        </Mark>
        <Mark bn="প্রথম লিখিত রূপ, যতদূর জানা" en="Earliest known in writing">
          <span className="h-px w-full bg-stone-500" />
          <span className="absolute right-0 h-2 w-2 rotate-45 border border-[var(--color-ground)] bg-stone-500" />
        </Mark>
      </ul>
    </figure>
  );
}
