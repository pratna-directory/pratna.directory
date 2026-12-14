import type { Face } from "@/lib/site";
import { LOGOTYPE_HEIGHT, LOGOTYPE_PATHS, LOGOTYPE_WIDTH, SHASTRA_LOGOTYPE_PATHS, SHASTRA_LOGOTYPE_WIDTH } from "./marks";

// Both logotypes share প্র and ত্ন (the first two paths); প্রত্নকোষ is the narrower, so in the wider frame it's
// set in by half the difference, which keeps either word centred.
const INSET = (SHASTRA_LOGOTYPE_WIDTH - LOGOTYPE_WIDTH) / 2;
const EASE = "cubic-bezier(0.4, 0, 0.2, 1)";

/**
 * The homepage's name, for the face chosen: প্রত্নকোষ or প্রত্নশাস্ত্র. প্র and ত্ন stay, sliding just enough to
 * keep the word centred, while কোষ gives way to শাস্ত্র: the old half fades and sinks a little as the new one
 * rises into place. Without motion (prefers-reduced-motion), it simply changes. Takes the text colour.
 */
export default function FaceLogotype({ face, className }: { face: Face; className?: string }) {
  const kosha = face === "kosha";
  const half = (shown: boolean) => ({
    opacity: shown ? 1 : 0,
    transform: `translateY(${shown ? 0 : 14}px)`,
    transition: `opacity 360ms ${EASE} ${shown ? "120ms" : "0ms"}, transform 480ms ${EASE}`,
  });
  return (
    <svg
      viewBox={`0 0 ${SHASTRA_LOGOTYPE_WIDTH} ${LOGOTYPE_HEIGHT}`}
      role="img"
      aria-label={kosha ? "প্রত্নকোষ" : "প্রত্নশাস্ত্র"}
      className={`[&_g]:motion-reduce:!transition-none ${className ?? ""}`}
      fill="currentColor"
      fillRule="evenodd"
    >
      <g style={{ transform: `translateX(${kosha ? INSET : 0}px)`, transition: `transform 480ms ${EASE}` }}>
        {LOGOTYPE_PATHS.slice(0, 2).map((d) => (
          <path key={d} d={d} />
        ))}
        <g style={half(kosha)} aria-hidden={!kosha}>
          {LOGOTYPE_PATHS.slice(2).map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <g style={half(!kosha)} aria-hidden={kosha}>
          {SHASTRA_LOGOTYPE_PATHS.slice(2).map(({ d, x }) => (
            <path key={d} d={d} transform={`translate(${x} 0)`} />
          ))}
        </g>
      </g>
    </svg>
  );
}
