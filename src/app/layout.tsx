import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import {
  Amiri,
  GFS_Didot,
  Gulzar,
  Instrument_Serif,
  JetBrains_Mono,
  Noto_Sans_Coptic,
  Noto_Sans_Egyptian_Hieroglyphs,
  Noto_Sans_Inscriptional_Pahlavi,
  Noto_Serif,
  Noto_Serif_Hebrew,
  Tiro_Bangla,
  Tiro_Devanagari_Sanskrit,
} from "next/font/google";
import localFont from "next/font/local";
import "@/styles/typography.css";
import "@/styles/glyph.css";
import "./globals.css";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import AppSetup from "@/components/pwa/AppSetup";
import { LanguageProvider } from "@/components/i18n/LanguageProvider";
import Topbar from "@/components/layout/Topbar";
import { FaceTransitions } from "@/components/layout/TransitionLink";
import Footer from "@/components/layout/Footer";
import FeedbackDialog from "@/components/forms/FeedbackDialog";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { OPEN_GRAPH } from "@/lib/seo";

// Tiro Bangla ships a single 400 weight. Never pair it with font-bold/font-semibold:
// browser faux-bold smears Bengali conjuncts. Hierarchy comes from size and tracking.
const tiroBangla = Tiro_Bangla({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["bengali", "latin"],
  variable: "--font-bengali",
  display: "swap",
});

// Newsreader, patched by scripts/patch-newsreader.py with the letters and marks transliteration needs and Google's cut
// of it lacks (ḥ ṃ ṭ, t̰, ā̊, du₁₁, ɱ, ʾ ʿ); see src/fonts/README.txt.
const newsreader = localFont({
  src: [
    { path: "../fonts/newsreader-roman.woff2", weight: "200 800", style: "normal" },
    { path: "../fonts/newsreader-italic.woff2", weight: "200 800", style: "italic" },
  ],
  variable: "--font-newsreader",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "latin-ext"],
  variable: "--font-mono",
  display: "swap",
});

// General-purpose fallback, and the face for Russian.
const notoSerif = Noto_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["cyrillic"],
  variable: "--font-noto-serif",
  display: "swap",
  preload: false,
});

// Cuneiform in the Old Babylonian sign forms of Steve Tinney's Cuneiform OB, the font Oracc and CDLI
// use, under the SIL Open Font License; see src/fonts/README.txt. Only pages with cuneiform
// download it, and Noto Sans Cuneiform fills in any sign it lacks.
const cuneiformOB = localFont({
  src: "../fonts/cuneiform-ob.woff2",
  weight: "400",
  style: "normal",
  variable: "--font-xsux",
  display: "swap",
  preload: false,
  declarations: [{ prop: "unicode-range", value: "U+12000-1254F" }],
  adjustFontFallback: false,
});

// Doulos SIL: the standard reference typeface for the International Phonetic Alphabet.
const doulosSil = localFont({
  src: "../fonts/DoulosSIL-Regular.woff2",
  weight: "400",
  style: "normal",
  variable: "--font-ipa",
  display: "swap",
  preload: false,
});

const gulzar = Gulzar({
  weight: "400",
  subsets: ["arabic"],
  variable: "--font-gulzar",
  display: "swap",
  preload: false,
});

const amiri = Amiri({
  weight: ["400", "700"],
  style: ["normal", "italic"],
  subsets: ["arabic"],
  variable: "--font-amiri",
  display: "swap",
  preload: false,
});

const tiroDevanagari = Tiro_Devanagari_Sanskrit({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["devanagari"],
  variable: "--font-deva",
  display: "swap",
  preload: false,
});

const notoHebrew = Noto_Serif_Hebrew({
  subsets: ["hebrew"],
  variable: "--font-hebr",
  display: "swap",
  preload: false,
});

const notoCoptic = Noto_Sans_Coptic({
  weight: "400",
  subsets: ["coptic"],
  variable: "--font-copt",
  display: "swap",
  preload: false,
});

const notoPahlavi = Noto_Sans_Inscriptional_Pahlavi({
  weight: "400",
  subsets: ["inscriptional-pahlavi"],
  variable: "--font-phli",
  display: "swap",
  preload: false,
});

const notoHieroglyphs = Noto_Sans_Egyptian_Hieroglyphs({
  weight: "400",
  subsets: ["egyptian-hieroglyphs"],
  variable: "--font-egyp",
  display: "swap",
  preload: false,
});

// প্রত্নক্রম's display face for English, on its event pages' headings only (src/app/krama/event); its Bengali face is
// --font-shokuntola (typography.css). Downloaded only by the pages that use it.
const instrumentSerif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin", "latin-ext"],
  variable: "--font-instrument",
  display: "swap",
  preload: false,
});

const gfsDidot = GFS_Didot({
  weight: "400",
  subsets: ["greek"],
  variable: "--font-grek",
  display: "swap",
  preload: false,
});

const fontVariables = [
  tiroBangla.variable,
  newsreader.variable,
  jetbrainsMono.variable,
  notoSerif.variable,
  doulosSil.variable,
  cuneiformOB.variable,
  gulzar.variable,
  amiri.variable,
  tiroDevanagari.variable,
  notoHebrew.variable,
  notoCoptic.variable,
  notoPahlavi.variable,
  notoHieroglyphs.variable,
  gfsDidot.variable,
  instrumentSerif.variable,
].join(" ");

export const metadata: Metadata = {
  ...(SITE_URL && { metadataBase: new URL(SITE_URL) }),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: { ...OPEN_GRAPH, type: "website" },
  twitter: { card: "summary_large_image" },
  // How iOS treats the site once it's added to the home screen.
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "default" },
};

// The browser's theme colour, which tints the installed app's status bar. AppSetup keeps it in
// step with dark mode and with entries' special themes.
export const viewport: Viewport = { themeColor: "#FDFCF7" };

// Applies the stored theme and language before first paint, so neither flashes. The theme is light
// unless someone has picked dark, whatever their device prefers. Also the entries' view, প্রত্নক্রম's
// reading in both languages at once, and whether the homepage opens with its opening (IntroReveal), once a visit.
const PREFERENCES_SCRIPT = `(function(){try{var d=document.documentElement,t=localStorage.getItem('pratnakosha-theme');if(t==='dark')d.classList.add('dark');if(localStorage.getItem('pratnakosha-lang')==='en'){d.dataset.lang='en';d.lang='en';}if(localStorage.getItem('pratnakosha-view')==='simple')d.dataset.view='simple';if(localStorage.getItem('pratnakosha-reading')==='parallel')d.dataset.reading='parallel';if(location.pathname==='/'&&!sessionStorage.getItem('pratna-intro')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)d.dataset.intro='1';}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="bn"
      data-lang="bn"
      data-view="detailed"
      data-scroll-behavior="smooth"
      className={fontVariables}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFERENCES_SCRIPT }} />
      </head>
      <body className="min-h-screen flex flex-col justify-between">
        <ThemeProvider>
          <LanguageProvider>
            <Topbar />
            <FaceTransitions />
            {children}
            <Footer />
            <FeedbackDialog />
            <AppSetup />
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
