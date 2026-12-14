/**
 * The logotype: প্র ত্ন কো ষ, traced from Old Bengali letterforms in Dragomir Dimitrov's
 * "Tables of the Old Bengali Script", in Indian and Tibetan Studies (PDF pp. 61, 66, 69).
 * ত্ন is the table's tne with its e-kara cut off; the tops are flush and its headline is lengthened.
 * Takes its colour from the text colour, so it follows the accent in both themes.
 */
import { LOGOTYPE_HEIGHT as HEIGHT, LOGOTYPE_PATHS as GLYPHS, LOGOTYPE_WIDTH as WIDTH } from "./marks";

export default function Logotype({
  height = 64,
  className,
}: {
  /** Height in px. The width follows from the logotype's proportions. */
  height?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      height={height}
      width={(height * WIDTH) / HEIGHT}
      role="img"
      aria-label="প্রত্নকোষ"
      className={className}
      fill="currentColor"
      fillRule="evenodd"
    >
      {GLYPHS.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
