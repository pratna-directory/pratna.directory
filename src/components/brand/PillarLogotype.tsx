import { LOGOTYPE_HEIGHT, PRATNA_PATHS, PRATNA_WIDTH } from "./marks";
import {
  KRAMA_LOGOTYPE_PATHS,
  KRAMA_LOGOTYPE_TOP,
  KRAMA_LOGOTYPE_WIDTH,
  LIPI_LOGOTYPE_PATHS,
  LIPI_LOGOTYPE_TOP,
  LIPI_LOGOTYPE_WIDTH,
  type PlacedGlyph,
} from "./pillar-marks";

const MARKS: Record<"pratna" | "krama" | "lipi", { name: string; width: number; top: number; glyphs: PlacedGlyph[] }> = {
  pratna: { name: "প্রত্ন", width: PRATNA_WIDTH, top: 0, glyphs: [] },
  krama: { name: "প্রত্নক্রম", width: KRAMA_LOGOTYPE_WIDTH, top: KRAMA_LOGOTYPE_TOP, glyphs: KRAMA_LOGOTYPE_PATHS },
  lipi: { name: "প্রত্নলিপি", width: LIPI_LOGOTYPE_WIDTH, top: LIPI_LOGOTYPE_TOP, glyphs: LIPI_LOGOTYPE_PATHS },
};

/**
 * প্রত্ন, or প্রত্নক্রম's or প্রত্নলিপি's logotype: প্র and ত্ন as প্রত্নকোষ's, then the pillar's own ending. Sized by
 * its className (a height, with `w-auto`); takes the text colour. With `overhang`, it's framed as প্রত্নকোষ's is, and
 * what rises above (লিপি's ি) stands out over the frame, so at the same height its letters are the same size and
 * sit on the same line as the other pillars' names.
 */
export default function PillarLogotype({ mark, overhang, className }: { mark: keyof typeof MARKS; overhang?: boolean; className?: string }) {
  const { name, width, top: rise, glyphs } = MARKS[mark];
  const top = overhang ? 0 : rise;
  return (
    <svg
      viewBox={`0 ${top} ${width} ${LOGOTYPE_HEIGHT - top}`}
      role="img"
      aria-label={name}
      className={className}
      overflow={overhang ? "visible" : undefined}
      fill="currentColor"
      fillRule="evenodd"
    >
      {PRATNA_PATHS.map((d) => (
        <path key={d} d={d} />
      ))}
      {glyphs.map(({ d, transform }) => (
        <path key={d} d={d} transform={transform} />
      ))}
    </svg>
  );
}
