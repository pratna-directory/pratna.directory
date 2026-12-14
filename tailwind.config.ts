import typography from "@tailwindcss/typography";
import type { Config } from "tailwindcss";
import colors from "tailwindcss/colors";

/**
 * Tailwind's stone scale, except that a special entry can replace every shade with one colour.
 * Text and borders follow --special-ink and fills follow --special-ground, so a fill never
 * takes the colour of the text on top of it; and the dark theme gives each shade its own
 * (--stone-700…), tinted to its navy. See typography.css.
 */
const stoneOr = (special: string) =>
  Object.fromEntries(Object.entries(colors.stone).map(([shade, hex]) => [shade, `var(${special}, var(--stone-${shade}, ${hex}))`]));

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Meets WCAG AA (4.5:1) on the page background in both themes.
        muted: "var(--color-muted)",
        accent: "var(--color-accent)",
        ground: "var(--color-ground)",
        stone: stoneOr("--special-ink"),
      },
      backgroundColor: {
        stone: stoneOr("--special-ground"),
      },
      fontSize: {
        // 12px is too small for Bengali conjuncts.
        xs: ["0.8125rem", { lineHeight: "1.25rem" }],
      },
      fontFamily: {
        bengali: ["var(--font-bengali)", "var(--font-fallbacks)"],
        editorial: ["var(--font-newsreader)", "var(--font-fallbacks)"],
        mono: ["var(--font-mono)", "var(--font-fallbacks)"],
        ipa: ["var(--font-ipa)", "var(--font-fallbacks)"],
        noto: ["var(--font-noto-serif)", "var(--font-fallbacks)"],
        nastaliq: ["var(--font-gulzar)", "var(--font-fallbacks)"],
        naskh: ["var(--font-amiri)", "var(--font-fallbacks)"],
        devanagari: ["var(--font-deva)", "var(--font-fallbacks)"],
        // প্রত্নক্রম's event headings only; see layout.tsx.
        shokuntola: ["var(--font-shokuntola)", "var(--font-bengali)", "var(--font-fallbacks)"],
        instrument: ["var(--font-instrument)", "var(--font-newsreader)", "var(--font-fallbacks)"],
      },
    },
  },
  plugins: [typography],
};

export default config;
