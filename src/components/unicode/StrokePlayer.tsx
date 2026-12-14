"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Hash, Pause, Play } from "lucide-react";
import { UL } from "@/lib/unicode/labels";
import L, { useSay } from "./L";
import type { StrokeData } from "@/lib/unicode/cjk";

const BUTTON =
  "inline-flex h-7 w-7 items-center justify-center border border-stone-300 hover:border-accent hover:text-accent disabled:opacity-30 dark:border-stone-700";

/** How long a stroke takes to draw: longer strokes take longer, within reason. */
const durationOf = (median: number[][]) => {
  let length = 0;
  for (let each = 1; each < median.length; each += 1) {
    length += Math.hypot(median[each][0] - median[each - 1][0], median[each][1] - median[each - 1][1]);
  }
  return Math.round(Math.min(900, Math.max(250, length * 0.9)));
};

/**
 * A character's strokes in writing order, drawn one at a time: each stroke's outline is uncovered along its
 * centre line, the way a brush moves. The data is Make Me a Hanzi's, in a 1024-unit box with y upwards.
 */
export default function StrokePlayer({ cp, data }: { cp: number; data: StrokeData }) {
  const t = useSay();
  const id = useId();
  const total = data.s.length;
  const [shown, setShown] = useState(total);
  const [drawing, setDrawing] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [numbers, setNumbers] = useState(false);
  const durations = useMemo(() => data.m.map(durationOf), [data]);

  useEffect(() => {
    setShown(total);
    setDrawing(-1);
    setPlaying(false);
  }, [cp, total]);

  useEffect(() => {
    if (!playing) return;
    const wait = shown === 0 ? 250 : (durations[shown - 1] ?? 400) + 150;
    const timer = setTimeout(() => {
      // The last stroke has finished drawing.
      if (shown >= total) {
        setPlaying(false);
        setDrawing(-1);
        return;
      }
      setDrawing(shown);
      setShown(shown + 1);
    }, wait);
    return () => clearTimeout(timer);
  }, [playing, shown, total, durations]);

  const step = (next: number) => {
    setPlaying(false);
    setDrawing(next > shown ? shown : -1);
    setShown(Math.max(0, Math.min(total, next)));
  };

  const active = shown < total || playing ? shown - 1 : -1;
  const label = t(UL.learner.stroke_order);

  return (
    <div>
      <svg viewBox="0 0 1024 1024" role="img" aria-label={label} className="aspect-square w-full max-w-[13rem] border border-stone-300 dark:border-stone-700">
        <g className="stroke-stone-300 dark:stroke-stone-700" strokeWidth={4} strokeDasharray="16 16">
          <line x1="0" y1="512" x2="1024" y2="512" />
          <line x1="512" y1="0" x2="512" y2="1024" />
          <line x1="0" y1="0" x2="1024" y2="1024" />
          <line x1="1024" y1="0" x2="0" y2="1024" />
        </g>
        <defs>
          {data.s.map((outline, index) => (
            <clipPath key={index} id={`${id}-clip-${index}`}>
              <path d={outline} transform="scale(1,-1) translate(0,-900)" />
            </clipPath>
          ))}
        </defs>
        <g transform="scale(1,-1) translate(0,-900)">
          {data.s.map((outline, index) => (
            <path
              key={index}
              d={outline}
              className={
                index >= shown || index === drawing
                  ? "fill-stone-200 dark:fill-stone-800"
                  : index === active
                    ? "fill-accent"
                    : "fill-current"
              }
            />
          ))}
        </g>
        {drawing >= 0 && drawing < shown && data.m[drawing] && (
          <g clipPath={`url(#${id}-clip-${drawing})`}>
            <path
              key={`${cp}-${drawing}-${shown}`}
              d={`M ${data.m[drawing].map(([x, y]) => `${x} ${900 - y}`).join(" L ")}`}
              pathLength={1}
              className={`stroke-draw ${drawing === active ? "stroke-accent" : "stroke-current"}`}
              style={{ animationDuration: `${durations[drawing]}ms` }}
              fill="none"
              strokeWidth={128}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}
        {numbers &&
          data.m.map((median, index) =>
            median[0] ? (
              <text
                key={index}
                x={median[0][0]}
                y={900 - median[0][1] - 12}
                fontSize={56}
                textAnchor="middle"
                className={index === active ? "fill-accent font-semibold" : "fill-stone-500"}
              >
                {index + 1}
              </text>
            ) : null
          )}
      </svg>
      <div className="mt-2 flex items-center gap-1">
        <button type="button" className={BUTTON} aria-label={t(UL.learner.previous_stroke)} disabled={shown === 0} onClick={() => step(shown - 1)}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={BUTTON}
          aria-label={t(playing ? UL.learner.pause : UL.learner.play)}
          onClick={() => {
            if (playing) return setPlaying(false);
            if (shown >= total) {
              setShown(0);
              setDrawing(-1);
            }
            setPlaying(true);
          }}
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
        <button type="button" className={BUTTON} aria-label={t(UL.learner.next_stroke)} disabled={shown >= total} onClick={() => step(shown + 1)}>
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={`${BUTTON} ${numbers ? "border-accent text-accent" : ""}`}
          aria-pressed={numbers}
          aria-label={t(UL.learner.stroke_numbers)}
          onClick={() => setNumbers(!numbers)}
        >
          <Hash className="h-3.5 w-3.5" />
        </button>
        <span className="ml-2 text-xs text-muted">
          {shown >= total && !playing ? (
            <L of={UL.learner.strokes_total} values={{ n: total }} />
          ) : (
            <L of={UL.learner.strokes_progress} values={{ n: Math.max(shown, 0), total }} />
          )}
        </span>
      </div>
    </div>
  );
}
