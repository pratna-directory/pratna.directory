"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import T from "@/components/i18n/T";
import { useLang } from "@/components/i18n/LanguageProvider";
import { axisYear } from "@/lib/krama/labels";
import { buildSegments, placeEvents, ticksFor, totalWidth, type ChartEpoch, type ChartEvent } from "@/lib/krama/timeline";
import type { Bilingual } from "@/lib/krama/types";

export interface TimelineEpoch extends ChartEpoch {
  title: Bilingual;
  period: Bilingual;
}

export interface TimelineEvent extends ChartEvent {
  approx: boolean;
  headline: Bilingual;
  date: Bilingual;
  summary: Bilingual;
}

const HEADER_H = 46;
const AXIS_H = 30;
const ROW_H = 20;
const LANE_PAD = 12;
const ZOOM_MIN = 0.35;
const ZOOM_MAX = 6;

/** Text in SVG in both languages: html[data-lang] shows one, as T does in HTML. */
function Both({ text }: { text: Bilingual }) {
  return (
    <>
      <tspan className="lang-bn font-bengali">{text.bn}</tspan>
      <tspan className="lang-en">{text.en}</tspan>
    </>
  );
}

const BUTTON = "inline-flex h-8 min-w-8 items-center justify-center border border-stone-300 px-2 text-sm text-stone-600 transition-colors hover:text-accent dark:border-stone-700 dark:text-stone-400";

/**
 * The events in their domains' lanes along a deep-time axis. Each epoch has its own scale; break marks show where it
 * changes. Ranges are bars, approximate dates hollow or dashed. Zoom with the buttons or Ctrl and the wheel; the
 * strip below is the whole span, and a click on it goes there. Hovering or tabbing to a mark shows its event below.
 */
export default function DeepTimeline({ epochs, events, domains }: { epochs: TimelineEpoch[]; events: TimelineEvent[]; domains: Array<{ id: string; label: Bilingual }> }) {
  const { lang } = useLang();
  const [zoom, setZoom] = useState(0.75);
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState({ left: 0, width: 1 });
  const scrollRef = useRef<HTMLDivElement>(null);
  const pendingCenter = useRef<number | null>(null);

  const segments = useMemo(() => buildSegments(epochs, events, zoom), [epochs, events, zoom]);
  const W = totalWidth(segments);
  const laneIds = useMemo(() => domains.map((domain) => domain.id), [domains]);
  const { placed, rowsPerLane } = useMemo(() => placeEvents(events, segments, laneIds), [events, segments, laneIds]);
  const byId = useMemo(() => new Map(events.map((event) => [event.id, event])), [events]);
  const epochById = useMemo(() => new Map(epochs.map((epoch) => [epoch.id, epoch])), [epochs]);

  const laneTops: number[] = [];
  let y = HEADER_H + AXIS_H + 6;
  for (const rows of rowsPerLane) {
    laneTops.push(y);
    y += rows * ROW_H + LANE_PAD * 2;
  }
  const H = y + 6;
  const chosen = selected ? byId.get(selected) : undefined;

  // Zooming keeps the middle of the view where it was.
  const zoomTo = useCallback(
    (next: number) => {
      const el = scrollRef.current;
      if (el && W > 0) pendingCenter.current = (el.scrollLeft + el.clientWidth / 2) / W;
      setZoom(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, next)));
    },
    [W]
  );

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || pendingCenter.current === null) return;
    el.scrollLeft = pendingCenter.current * W - el.clientWidth / 2;
    pendingCenter.current = null;
  }, [W]);

  const fit = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    pendingCenter.current = 0.5;
    setZoom(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, el.clientWidth / totalWidth(buildSegments(epochs, events, 1)))));
  }, [epochs, events]);

  // Ctrl (or ⌘) and the wheel zoom at the pointer; the wheel alone scrolls.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      pendingCenter.current = (el.scrollLeft + (event.clientX - el.getBoundingClientRect().left)) / el.scrollWidth;
      setZoom((now) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, now * (event.deltaY < 0 ? 1.15 : 1 / 1.15))));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const frame = useRef(0);
  const syncView = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (el?.scrollWidth) setView({ left: el.scrollLeft / el.scrollWidth, width: el.clientWidth / el.scrollWidth });
    });
  }, []);
  useEffect(() => {
    syncView();
    window.addEventListener("resize", syncView);
    return () => window.removeEventListener("resize", syncView);
  }, [syncView, W]);

  const jumpTo = (ratio: number) => {
    const el = scrollRef.current;
    el?.scrollTo({ left: ratio * el.scrollWidth - el.clientWidth / 2, behavior: "smooth" });
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex">
          <button type="button" className={BUTTON} onClick={() => zoomTo(zoom / 1.4)} aria-label={lang === "en" ? "Zoom out" : "ছোট করুন"} title={lang === "en" ? "Zoom out" : "ছোট করুন"}>
            −
          </button>
          <button type="button" className={`${BUTTON} -ml-px`} onClick={() => zoomTo(zoom * 1.4)} aria-label={lang === "en" ? "Zoom in" : "বড় করুন"} title={lang === "en" ? "Zoom in" : "বড় করুন"}>
            +
          </button>
          <button type="button" className={`${BUTTON} -ml-px`} onClick={fit}>
            <T bn="পুরোটা" en="Fit" />
          </button>
        </div>
        <p className="text-sm text-muted">
          <T bn="প্রতিটি যুগের মাপ আলাদা; ভাঙা দাগে মাপ বদলায়। Ctrl চেপে স্ক্রল করে বড়-ছোট করুন।" en="Each epoch has its own scale; break marks show where it changes. Ctrl and scroll to zoom." />
        </p>
      </div>

      <div className="flex border border-stone-200 dark:border-stone-800">
        <div className="relative w-24 shrink-0 border-r border-stone-200 dark:border-stone-800 sm:w-36" style={{ height: H }}>
          {domains.map((domain, index) => (
            <div key={domain.id} className="absolute left-0 right-0 flex items-center px-2 text-sm leading-tight text-muted sm:px-3" style={{ top: laneTops[index], height: rowsPerLane[index] * ROW_H + LANE_PAD * 2 }}>
              <T bn={<span className="font-bengali">{domain.label.bn}</span>} en={domain.label.en} />
            </div>
          ))}
        </div>

        <div ref={scrollRef} className="relative min-w-0 flex-1 overflow-x-auto overflow-y-hidden" onScroll={syncView}>
          <svg width={W} height={H} role="img" aria-label={lang === "en" ? "Events by epoch and domain" : "যুগ আর ক্ষেত্র অনুযায়ী ঘটনা"} className="block select-none">
            <defs>
              {segments.map((segment) => (
                <clipPath key={segment.id} id={`krama-clip-${segment.id}`}>
                  <rect x={segment.x + 2} y={0} width={Math.max(0, segment.width - 4)} height={HEADER_H + AXIS_H} />
                </clipPath>
              ))}
            </defs>

            {segments.map((segment, index) => {
              const epoch = epochById.get(segment.id)!;
              return (
                <g key={segment.id}>
                  <rect x={segment.x} y={0} width={segment.width} height={H} className="fill-stone-500" fillOpacity={index % 2 ? 0.06 : 0} />
                  <g clipPath={`url(#krama-clip-${segment.id})`}>
                    <a href={`/krama/epoch/${segment.id}`}>
                      <text x={segment.x + 10} y={19} className="fill-current text-[14px] hover:fill-accent">
                        <Both text={epoch.title} />
                      </text>
                    </a>
                    <text x={segment.x + 10} y={36} className="fill-stone-500 text-[11px]">
                      <Both text={epoch.period} />
                    </text>
                  </g>
                  {index > 0 && (
                    <g>
                      {/* The break: the scale changes here. */}
                      <line x1={segment.x - 4} y1={HEADER_H + 10} x2={segment.x} y2={HEADER_H + 20} className="stroke-accent" strokeWidth={1.5} />
                      <line x1={segment.x} y1={HEADER_H + 10} x2={segment.x + 4} y2={HEADER_H + 20} className="stroke-accent" strokeWidth={1.5} />
                      <line x1={segment.x} y1={HEADER_H + AXIS_H} x2={segment.x} y2={H} className="stroke-stone-300 dark:stroke-stone-700" />
                    </g>
                  )}
                  {ticksFor(segment).map((year) => {
                    const x = segment.x + ((year - segment.start) / (segment.end - segment.start)) * segment.width;
                    return (
                      <g key={year}>
                        <line x1={x} x2={x} y1={HEADER_H + 16} y2={HEADER_H + 22} className="stroke-stone-400" />
                        <text x={x} y={HEADER_H + 12} textAnchor="middle" className="fill-stone-500 text-[11px]">
                          <Both text={axisYear(year)} />
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}

            <line x1={0} x2={W} y1={HEADER_H + 22} y2={HEADER_H + 22} className="stroke-stone-400 dark:stroke-stone-600" />
            {laneTops.slice(1).map((top) => (
              <line key={top} x1={0} x2={W} y1={top} y2={top} className="stroke-stone-300 dark:stroke-stone-700" strokeDasharray="2 4" />
            ))}

            {placed.map((place) => {
              const event = byId.get(place.id)!;
              const cy = laneTops[place.lane] + LANE_PAD + place.row * ROW_H + ROW_H / 2;
              const isChosen = place.id === selected;
              return (
                <a
                  key={place.id}
                  href={`/krama/event/${place.id}`}
                  aria-label={`${event.date[lang]}: ${event.headline[lang]}`}
                  onMouseEnter={() => setSelected(place.id)}
                  onFocus={() => setSelected(place.id)}
                  className="group outline-none"
                >
                  <title>{`${event.date[lang]}: ${event.headline[lang]}`}</title>
                  {place.x2 !== undefined ? (
                    <rect
                      x={place.x}
                      y={cy - 4}
                      width={place.x2 - place.x}
                      height={8}
                      className="fill-accent stroke-accent group-hover:[fill-opacity:1] group-focus-visible:[fill-opacity:1]"
                      fillOpacity={event.approx ? 0.3 : 0.7}
                      strokeWidth={isChosen ? 2 : 1}
                      strokeDasharray={event.approx ? "3 2" : undefined}
                    />
                  ) : (
                    <circle
                      cx={place.x}
                      cy={cy}
                      r={isChosen ? 7 : 5}
                      className={`${event.approx ? "fill-[var(--color-ground)]" : "fill-accent"} stroke-accent group-hover:fill-accent group-focus-visible:fill-accent`}
                      strokeWidth={event.approx ? 1.5 : 1}
                    />
                  )}
                  {isChosen && <circle cx={place.x2 !== undefined ? (place.x + place.x2) / 2 : place.x} cy={cy} r={11} className="fill-none stroke-accent" strokeOpacity={0.5} />}
                </a>
              );
            })}
          </svg>
        </div>
      </div>

      {/* The whole span: the epochs, a tick per event, and the part in view framed. */}
      <svg
        className="mt-2 block h-6 w-full cursor-pointer"
        viewBox="0 0 1000 24"
        preserveAspectRatio="none"
        role="button"
        tabIndex={0}
        aria-label={lang === "en" ? "The whole timeline: click to go there" : "পুরো সময়রেখা: যেখানে যেতে চান, চাপুন"}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          jumpTo((event.clientX - rect.left) / rect.width);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") jumpTo(view.left);
          if (event.key === "ArrowRight") jumpTo(view.left + view.width);
        }}
      >
        {segments.map((segment, index) => (
          <rect key={segment.id} x={(segment.x / W) * 1000} y={6} width={(segment.width / W) * 1000} height={12} className="fill-stone-500" fillOpacity={index % 2 ? 0.18 : 0.08} />
        ))}
        {placed.map((place) => (
          <rect key={place.id} x={(place.x / W) * 1000 - 0.5} y={9} width={1} height={6} className="fill-accent" />
        ))}
        <rect x={view.left * 1000} y={1} width={Math.max(4, view.width * 1000)} height={22} className="fill-none stroke-accent" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      </svg>

      <div aria-live="polite" className="mt-4 min-h-[8.5rem] border border-stone-200 p-4 dark:border-stone-800">
        {chosen ? (
          <>
            <p className="text-sm text-accent">
              <T bn={<span className="font-bengali">{chosen.date.bn}</span>} en={chosen.date.en} />
              {chosen.approx && (
                <span className="ml-2 text-muted">
                  <T bn="(আনুমানিক)" en="(approximate)" />
                </span>
              )}
            </p>
            <p className="mt-1 text-xl leading-snug">
              <T bn={<span className="font-bengali">{chosen.headline.bn}</span>} en={chosen.headline.en} />
            </p>
            <p className="mt-2 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
              <T bn={<span className="font-bengali">{chosen.summary.bn}</span>} en={chosen.summary.en} />
            </p>
            <Link href={`/krama/event/${chosen.id}`} className="mt-3 inline-block text-sm text-accent hover:underline">
              <T bn="পুরো বিবরণ →" en="Full record →" />
            </Link>
          </>
        ) : (
          <p className="text-sm text-muted">
            <T bn="কোনো চিহ্নের ওপর রাখুন বা Tab চাপুন; তার ঘটনা এখানে দেখা যাবে। ফাঁপা বিন্দু বা ডোরাকাটা দণ্ড মানে আনুমানিক তারিখ।" en="Hover over a mark or Tab to it to see its event here. Hollow dots and dashed bars are approximate dates." />
          </p>
        )}
      </div>
    </div>
  );
}
