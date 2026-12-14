"use client";

import ScriptText from "@/components/typography/ScriptText";
import type { ISO15924ScriptCode } from "@/types/pratnakosha";
import { fontFor } from "@/lib/unicode/fontModes";
import { useUnicodeFont } from "./useUnicodeFont";

const SIZES = { base: "text-base", lg: "text-lg", xl: "text-xl", "2xl": "text-2xl", "3xl": "text-3xl", "5xl": "text-5xl", "6xl": "text-6xl" } as const;
/** Unifont is drawn on a 16-pixel grid, and is only sharp at multiples of 16 pixels. */
const PIXEL_SIZES: Record<keyof typeof SIZES, string> = {
  base: "text-[16px]",
  lg: "text-[16px]",
  xl: "text-[32px]",
  "2xl": "text-[32px]",
  "3xl": "text-[32px]",
  "5xl": "text-[48px]",
  "6xl": "text-[64px]",
};

/**
 * A character as the Unicode pages draw it: in the site's font for its script, or in the font the reader picked.
 * `script` is the site's script code, such as Beng or Hans.
 */
export default function Glyph({ text, script, size = "xl" }: { text: string; script?: string; size?: keyof typeof SIZES }) {
  const [mode] = useUnicodeFont();
  const font = fontFor(mode, script);
  if (!font) return <ScriptText text={text} script={script as ISO15924ScriptCode | undefined} size={size} />;
  const sized = font.group === "unifont" ? PIXEL_SIZES[size] : SIZES[size];
  return (
    <span lang={font.lang} className={`${sized} leading-none`} style={{ fontFamily: font.family }}>
      {font.stylesheet && <link rel="stylesheet" href={font.stylesheet} precedence="default" />}
      {text}
    </span>
  );
}
