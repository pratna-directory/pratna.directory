"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import T from "@/components/i18n/T";
import { toBnDigits } from "@/lib/format";
import { moonAge, moonAt, PHASES, phaseName, tithi } from "@/lib/moon";
import type { MoonDay } from "@/lib/moonData";

const bn = (text: string) => <span className="font-bengali">{text}</span>;

/** The lit part of a disk of radius r at (r, r), as seen from the north: the right side lit while waxing. */
function litPath(r: number, lit: number, waxing: boolean) {
  const rx = Math.abs(1 - 2 * lit) * r;
  const limb = waxing ? 1 : 0;
  const terminator = (lit < 0.5) === waxing ? 0 : 1;
  return `M ${r} 0 A ${r} ${r} 0 0 ${limb} ${r} ${2 * r} A ${rx} ${r} 0 0 ${terminator} ${r} 0 Z`;
}

function MoonDisk({ lit, waxing, className }: { lit: number; waxing: boolean; className: string }) {
  const r = 12;
  return (
    <svg viewBox={`-1 -1 ${2 * r + 2} ${2 * r + 2}`} className={className} aria-hidden="true">
      <circle cx={r} cy={r} r={r} className="fill-stone-200 stroke-stone-300 dark:fill-stone-800 dark:stroke-stone-700" strokeWidth={0.75} />
      <path d={litPath(r, lit, waxing)} className="fill-accent" />
    </svg>
  );
}

/** A moment in the visitor's own time zone, as "শুক্র, ২৪ ডিসেম্বর, ০৭:২৮". */
function when(iso: string, locale: "bn-BD" | "en-GB") {
  const at = new Date(iso);
  const date = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "long" }).format(at);
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at);
  return `${date}, ${time}`;
}

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-stone-200 py-2 dark:border-stone-800">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

/**
 * Tonight's moon at the right of the homepage's day row, drawn from the visitor's clock and redrawn every ten minutes,
 * with its phase and how much of it is lit; it opens a window with the tithi, the moon's age, Dhaka's moonrise and
 * moonset, and the next four phases (`day`, from src/lib/moonData.ts). Drawn only in the browser, so the server's
 * moment never mismatches; its room is kept meanwhile.
 */
export default function MoonPhase({ day }: { day: MoonDay }) {
  const [moon, setMoon] = useState<ReturnType<typeof moonAt> | null>(null);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const sync = () => setMoon(moonAt(new Date()));
    sync();
    const timer = window.setInterval(sync, 600_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);

  const size = "h-9 w-9 sm:h-10 sm:w-10 lg:h-8 lg:w-8";
  if (!moon) return <span className={`ml-auto shrink-0 self-center ${size}`} aria-hidden="true" />;

  const name = phaseName(moon);
  const percent = Math.round(moon.lit * 100);
  const age = moonAge(moon.elongation).toFixed(1);
  const day_ = tithi(moon.elongation);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${name.en}, ${percent}% lit: more about the moon`}
        title={`${name.en}, ${percent}% lit`}
        className="group ml-auto flex shrink-0 items-center gap-2.5 self-center"
      >
        <span className="hidden text-right text-xs leading-tight text-muted transition-colors group-hover:text-accent sm:block">
          <T bn={bn(name.bn)} en={name.en} />
          <br />
          <T bn={bn(`${toBnDigits(percent)}% আলোকিত`)} en={`${percent}% lit`} />
        </span>
        <MoonDisk lit={moon.lit} waxing={moon.waxing} className={size} />
      </button>

      {open && (
        <dialog
          ref={dialog}
          aria-label="চাঁদ / The moon"
          onClose={() => setOpen(false)}
          onMouseDown={(event) => {
            if (event.target === dialog.current) dialog.current.close();
          }}
          className="entry-dialog m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-sm overflow-y-auto border border-stone-300 bg-ground text-[color:var(--color-ink)] dark:border-stone-700"
        >
          <div className="p-5 text-sm">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base">
                <T bn={bn("আজকের চাঁদ")} en="Today's moon" />
              </h2>
              <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="text-muted transition-colors hover:text-accent">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 flex items-center gap-5">
              <MoonDisk lit={moon.lit} waxing={moon.waxing} className="h-24 w-24 shrink-0" />
              <div>
                <p className="text-xl text-accent">
                  <T bn={bn(name.bn)} en={name.en} />
                </p>
                <p className="mt-1 text-muted">
                  <T bn={bn(`${toBnDigits(percent)}% আলোকিত`)} en={`${percent}% lit`} />
                </p>
              </div>
            </div>

            <dl className="mt-5">
              <Row label={<T bn={bn("তিথি")} en="Tithi" />}>
                <T bn={bn(day_.bn)} en={day_.en} />
              </Row>
              <Row label={<T bn={bn("চাঁদের বয়স")} en="Age" />}>
                <T bn={bn(`${toBnDigits(age)} দিন`)} en={`${age} days`} />
              </Row>
              {day.rise && (
                <Row label={<T bn={bn("ঢাকায় চাঁদ ওঠা")} en="Moonrise in Dhaka" />}>
                  <T bn={bn(toBnDigits(day.rise))} en={day.rise} />
                </Row>
              )}
              {day.set && (
                <Row label={<T bn={bn("ঢাকায় চাঁদ ডোবা")} en="Moonset in Dhaka" />}>
                  <T bn={bn(toBnDigits(day.set))} en={day.set} />
                </Row>
              )}
            </dl>

            <h3 className="mt-5 text-muted">
              <T bn={bn("সামনের পর্ব")} en="Coming phases" />
            </h3>
            <ul className="mt-1">
              {day.phases.map((phase) => (
                <li key={phase.at} className="flex items-baseline justify-between gap-4 border-b border-stone-200 py-2 dark:border-stone-800">
                  <T bn={bn(PHASES[phase.kind].bn)} en={PHASES[phase.kind].en} />
                  <span className="text-right text-muted">
                    <T bn={bn(when(phase.at, "bn-BD"))} en={when(phase.at, "en-GB")} />
                  </span>
                </li>
              ))}
            </ul>

            <p className="mt-4 text-xs text-muted">
              {day.source === "usno" ? (
                <T
                  bn={bn("পর্বের সময় আর চাঁদ ওঠা-ডোবার তথ্য ইউএস নেভাল অবজারভেটরির। সময় আপনার ঘড়ি অনুযায়ী; তিথি আর বয়স আনুমানিক।")}
                  en="Phase times and moonrise from the US Naval Observatory, in your own time zone. Tithi and age are approximate."
                />
              ) : (
                <T bn={bn("সময় আপনার ঘড়ি অনুযায়ী, হিসাব করে বের করা; কয়েক মিনিট এদিক-ওদিক হতে পারে।")} en="Times are worked out here, in your own time zone, and may be a few minutes off." />
              )}
            </p>
          </div>
        </dialog>
      )}
    </>
  );
}
