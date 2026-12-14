import type { CSSProperties } from "react";
import type { ConfidenceTier } from "@/types/pratnakosha";
import {
  CENTRE_X,
  LEFT,
  MIDDLE,
  SIDE,
  STROKE_WIDTH,
  STROKES_WRITTEN,
  TOP,
  strokesFor,
  type GlyphWeight,
} from "./marks";

export type GlyphState = "whole" | "writing" | "searching" | "empty" | "tilted";

// The geometry lives in ./marks, which the link-preview images draw from too.
/** The same geometry at two stroke weights; "small" is heavier so it survives at 16 px. */
export type { GlyphWeight };

const LAST_STROKE_ORDER = 4;
const CROSS_STROKES = [0, 1];
const BOX_STROKES = [2, 3, 4];

/** The lean of the cross on the 404 page, after the bent cross of the Holy Crown of Hungary. */
const CROSS_TILT_DEGREES = 14;

const STROKE_ORDERS = [0, 1, 2, 3, 4];

function unwrittenStrokes(tier: ConfidenceTier): number[] {
  return STROKE_ORDERS.slice(STROKES_WRITTEN[tier]);
}

/** Strokes not written yet, as thin dashed lines, so the mark keeps its shape. */
function GhostStrokes({ weight, orders }: { weight: GlyphWeight; orders: number[] }) {
  return (
    <>
      {strokesFor(weight)
        .filter((stroke) => orders.includes(stroke.order))
        .map((stroke) => (
          <path key={stroke.d} d={stroke.d} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.55} />
        ))}
    </>
  );
}

function Strokes({
  weight,
  lost = [],
  animated = false,
}: {
  weight: GlyphWeight;
  lost?: number[];
  animated?: boolean;
}) {
  return (
    <>
      {strokesFor(weight)
        .filter((stroke) => !lost.includes(stroke.order))
        .map((stroke) => (
          <path
            key={stroke.d}
            d={stroke.d}
            strokeWidth={STROKE_WIDTH[weight]}
            pathLength={100}
            className={animated ? "glyph-stroke" : undefined}
            style={animated ? { animationName: `glyph-write-${stroke.order}` } : undefined}
          />
        ))}
    </>
  );
}

/**
 * The site's mark, 古, drawn as separate strokes so it can write itself and show states.
 * It has no fixed colour of its own: it takes the accent from `text-accent` on the element.
 */
export default function AncientGlyph({
  state = "whole",
  tier,
  weight = "display",
  size = 96,
  label,
  className = "",
}: {
  state?: GlyphState;
  /** Leaves the glyph unfinished to match a confidence tier. */
  tier?: ConfidenceTier;
  weight?: GlyphWeight;
  size?: number;
  /** Set when the glyph carries meaning on its own; otherwise it's hidden from screen readers. */
  label?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox={`${LEFT} ${TOP} ${SIDE} ${SIDE * 2}`}
      width={size / 2}
      height={size}
      fill="none"
      stroke="currentColor"
      overflow="visible"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`shrink-0 text-accent ${className}`}
    >
      {state === "searching" ? (
        // A magnifying glass: the box grows into a lens much larger than the cross, its handle.
        // Then the whole thing travels, keeping that form, before settling back.
        <g className="glyph-lens">
          <Strokes weight={weight} lost={BOX_STROKES} />
          <rect
            x={LEFT + STROKE_WIDTH[weight] / 2}
            y={MIDDLE + STROKE_WIDTH[weight] / 2}
            width={SIDE - STROKE_WIDTH[weight]}
            height={SIDE - STROKE_WIDTH[weight]}
            strokeWidth={STROKE_WIDTH[weight]}
            className="glyph-lens-glass"
            style={{ "--glyph-stroke": `${STROKE_WIDTH[weight]}px` } as CSSProperties}
          />
        </g>
      ) : state === "tilted" ? (
        <>
          <Strokes weight={weight} lost={CROSS_STROKES} />
          <g transform={`rotate(${CROSS_TILT_DEGREES} ${CENTRE_X} ${MIDDLE})`}>
            <Strokes weight={weight} lost={BOX_STROKES} />
            {/* Runs the foot of the cross into the box, so leaning opens no gap at the joint. */}
            <path d={`M${CENTRE_X} ${MIDDLE}v${STROKE_WIDTH[weight] / 2}`} strokeWidth={STROKE_WIDTH[weight]} />
          </g>
        </>
      ) : state === "empty" ? (
        <>
          <Strokes weight={weight} lost={[LAST_STROKE_ORDER]} />
          <GhostStrokes weight={weight} orders={[LAST_STROKE_ORDER]} />
        </>
      ) : tier ? (
        <>
          <Strokes weight={weight} lost={unwrittenStrokes(tier)} />
          <GhostStrokes weight={weight} orders={unwrittenStrokes(tier)} />
        </>
      ) : (
        <Strokes weight={weight} animated={state === "writing"} />
      )}
    </svg>
  );
}
