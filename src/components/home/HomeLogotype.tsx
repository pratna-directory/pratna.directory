import { LOGOTYPE_HEIGHT, LOGOTYPE_PATHS, LOGOTYPE_WIDTH, PRATNA_PATHS, PRATNA_WIDTH, SHASTRA_LOGOTYPE_PATHS, SHASTRA_LOGOTYPE_WIDTH } from "@/components/brand/marks";
import {
  KRAMA_LOGOTYPE_PATHS,
  KRAMA_LOGOTYPE_WIDTH,
  LIPI_LOGOTYPE_PATHS,
  LIPI_LOGOTYPE_TOP,
  LIPI_LOGOTYPE_WIDTH,
} from "@/components/brand/pillar-marks";
import type { Pillar } from "@/lib/site";

/** Each ending's glyphs, as each is set after প্রত্ন. */
const ENDINGS: Record<Pillar, Array<{ d: string; transform?: string }>> = {
  kosha: LOGOTYPE_PATHS.slice(2).map((d) => ({ d })),
  shastra: SHASTRA_LOGOTYPE_PATHS.slice(2).map(({ d, x }) => ({ d, transform: `translate(${x} 0)` })),
  krama: KRAMA_LOGOTYPE_PATHS,
  lipi: LIPI_LOGOTYPE_PATHS,
};

/** The widest word, প্রত্নলিপি, is the frame: each word is set in by half what it lacks, so it stays centred. */
const INSETS: Record<Pillar | "all", number> = {
  all: (LIPI_LOGOTYPE_WIDTH - PRATNA_WIDTH) / 2,
  kosha: (LIPI_LOGOTYPE_WIDTH - LOGOTYPE_WIDTH) / 2,
  shastra: (LIPI_LOGOTYPE_WIDTH - SHASTRA_LOGOTYPE_WIDTH) / 2,
  krama: (LIPI_LOGOTYPE_WIDTH - KRAMA_LOGOTYPE_WIDTH) / 2,
  lipi: 0,
};

/** A tenth of a unit is a hundredth of a pixel here: the paths' finer decimals only make the page heavier. */
const trim = (d: string) => d.replace(/(\.\d)\d+/g, "$1");

/**
 * The homepage's name: প্রত্ন, and each pillar's ending, all drawn once. Which ending shows, and where the word sits,
 * follow `data-tab` on the element around it (`.home-logo` in typography.css), so choosing a tab moves the word
 * and swaps its ending without drawing it again. Server only, so the paths come in the page and not in its script.
 */
export default function HomeLogotype({ className = "" }: { className?: string }) {
  return (
    <>
    {/* Where the word sits for each tab, worked out from the words' widths; React lifts it into the head. */}
    <style href="home-logotype" precedence="default">
      {Object.entries(INSETS)
        .map(([tab, inset]) => `.home-logo[data-tab="${tab}"] .home-word{transform:translateX(${inset.toFixed(2)}px)}`)
        .join("")}
    </style>
    <svg
      viewBox={`0 ${LIPI_LOGOTYPE_TOP} ${LIPI_LOGOTYPE_WIDTH} ${LOGOTYPE_HEIGHT - LIPI_LOGOTYPE_TOP}`}
      role="img"
      aria-label="প্রত্ন"
      className={className}
      fill="currentColor"
      fillRule="evenodd"
    >
      <g className="home-word">
        {PRATNA_PATHS.map((d) => (
          <path key={d} d={d} />
        ))}
        {(Object.keys(ENDINGS) as Pillar[]).map((pillar) => (
          <g key={pillar} className="home-ending" data-ending={pillar}>
            {ENDINGS[pillar].map(({ d, transform }) => (
              <path key={d} d={trim(d)} transform={transform} />
            ))}
          </g>
        ))}
      </g>
    </svg>
    </>
  );
}
