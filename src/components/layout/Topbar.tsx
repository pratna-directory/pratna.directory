"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { MessageSquarePlus, Moon, Search, Sun, X } from "lucide-react";
import T from "@/components/i18n/T";
import { openEntryDialog } from "@/components/entry/entryDialogEvent";
import AncientGlyph from "@/components/brand/AncientGlyph";
import UnicodeLogo from "@/components/brand/UnicodeLogo";
import { useTheme } from "@/components/theme/ThemeProvider";
import { useLang } from "@/components/i18n/LanguageProvider";
import { useSlashFocus } from "@/components/search/useSlashFocus";
import { KRAMA_OPEN, SHASTRA_LISTED, inKrama, pillarOf, type Face, type Pillar } from "@/lib/site";
import NavLink from "./NavLink";
import PillarMenu from "./PillarMenu";
import { useHomeFaceChosen, usePageFace } from "./usePageFace";

// Tighter on phones, so the links fit beside the name and the buttons at 375 px.
const NAV_LINK = "inline-flex h-11 shrink-0 items-center px-0.5 sm:px-1 focus-visible:-outline-offset-2";
// The square buttons at the right: Unicode, language, theme.
const TOOL = "inline-flex h-8 w-8 shrink-0 items-center justify-center hover:text-accent";

/** Each face's links: প্রত্নকোষ's index and guide, প্রত্নশাস্ত্র's library. */
const NAV: Record<Face, Array<{ href: string; bn: string; en: string }>> = {
  kosha: [
    { href: "/kosha", bn: "সূচি", en: "Index" },
    { href: "/guide", bn: "নির্দেশিকা", en: "Guide" },
    { href: "/pronunciation/ipa", bn: "ধ্বনি", en: "Phone" },
  ],
  shastra: [{ href: "/shastra", bn: "গ্রন্থসূচি", en: "Library" }],
};

/** প্রত্নক্রম's links, on its own pages, which aren't a face's yet, once it opens. Its name beside the mark leads to its list. */
const KRAMA_NAV = !KRAMA_OPEN ? [] : [
  { href: "/krama/timeline", bn: "সময়চিত্র", en: "Chart" },
  { href: "/krama/sources", bn: "উৎস", en: "Sources" },
];

const PLACEHOLDERS: Record<Face, { bn: string; en: string }> = {
  kosha: { bn: "নাম খুঁজুন", en: "Search names" },
  shastra: { bn: "শাস্ত্রে খুঁজুন", en: "Search texts" },
};
const LABELS: Record<Face, { bn: string; en: string }> = {
  kosha: { bn: "নাম বা ধাতু খুঁজুন", en: "Search a name or root" },
  shastra: { bn: "প্রত্নশাস্ত্রের গ্রন্থে খুঁজুন", en: "Search the texts of Pratnashastra" },
};
const MODES: Array<{ id: Face; bn: string; en: string }> = [
  { id: "shastra", bn: "শাস্ত্র", en: "Śāstra" },
  { id: "kosha", bn: "কোষ", en: "Koṣa" },
];

/** The other language, as one button: বাং in English, EN in Bengali. */
function LangSwitch() {
  const { lang, setLang } = useLang();
  const other = lang === "bn" ? "en" : "bn";
  return (
    <button
      type="button"
      onClick={() => setLang(other)}
      aria-label={other === "en" ? "Switch to English" : "বাংলায় দেখুন"}
      title={other === "en" ? "English" : "বাংলা"}
      className={`${TOOL} ${other === "bn" ? "font-bengali" : ""}`}
    >
      {other === "en" ? "EN" : "বাং"}
    </button>
  );
}

/**
 * The bar's search. With প্রত্নশাস্ত্র listed it has two modes joined to its box, শাস্ত্র (the texts, on
 * প্রত্নশাস্ত্র's search page) and কোষ (the entries' names and roots, on /kosha), starting in the mode of the
 * page's face. On wider screens it sits in the bar; on phones and tablets an icon opens it over the whole bar,
 * with a button to close it, so it never sits half over the name.
 */
function CompactSearch({ face, showModes }: { face: Face; showModes: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const { lang } = useLang();
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<Face>(face);
  const [isOpen, setIsOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  useSlashFocus(inputRef);

  useEffect(() => setMode(face), [face]);
  // A new page closes the phone's search.
  useEffect(() => setIsOpen(false), [pathname]);
  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  const searching: Face = showModes ? mode : "kosha";
  const close = () => {
    setIsOpen(false);
    setQuery("");
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={lang === "bn" ? "খুঁজুন" : "Search"}
        aria-expanded={isOpen}
        className={`${TOOL} md:hidden`}
      >
        <Search className="h-4 w-4" />
      </button>
      <form
        role="search"
        action={searching === "shastra" ? "/shastra/search" : "/kosha"}
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = query.trim();
          if (!trimmed) return;
          router.push(searching === "shastra" ? `/shastra/search?q=${encodeURIComponent(trimmed)}` : `/kosha?q=${encodeURIComponent(trimmed)}`);
          inputRef.current?.blur();
        }}
        className={`${
          isOpen ? "absolute inset-0 z-40 flex items-center gap-2 bg-[var(--color-ground)] px-3 sm:px-6" : "hidden"
        } md:static md:z-auto md:flex md:shrink-0 md:gap-0 md:bg-transparent md:px-0 ${showModes ? "md:w-64 lg:w-72" : "md:w-56"}`}
      >
        {/* The box and its modes as one frame: on phones it fills the bar beside the close button. */}
        <div className="flex h-9 min-w-0 flex-1 border border-stone-300 focus-within:border-accent dark:border-stone-700 md:h-8">
          {showModes && (
            <div role="radiogroup" aria-label={lang === "bn" ? "কোথায় খুঁজবেন" : "Where to search"} className="flex shrink-0 border-r border-stone-300 dark:border-stone-700">
              {MODES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={mode === option.id}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setMode(option.id);
                    inputRef.current?.focus();
                  }}
                  className={`inline-flex items-center px-2 transition-colors md:px-1.5 ${mode === option.id ? "bg-accent text-ground" : "hover:text-accent"}`}
                >
                  <T bn={option.bn} en={option.en} />
                </button>
              ))}
            </div>
          )}
          <input
            ref={inputRef}
            type="search"
            name="q"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") close();
            }}
            placeholder={PLACEHOLDERS[searching][lang]}
            aria-label={LABELS[searching][lang]}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            className="h-full w-full min-w-0 bg-transparent px-2 text-sm outline-none placeholder:text-muted md:text-xs [&::-webkit-search-cancel-button]:hidden"
          />
        </div>
        <button
          type="button"
          onClick={close}
          aria-label={lang === "bn" ? "বন্ধ করুন" : "Close"}
          className={`${TOOL} -mr-1 md:hidden`}
        >
          <X className="h-4 w-4" />
        </button>
      </form>
    </>
  );
}

export default function Topbar() {
  const pathname = usePathname();
  const { toggleTheme } = useTheme();
  const { lang } = useLang();
  // The homepage and the pillars' own pages (the index, the library, /krama, /lipi) show the homepage's name and
  // search, so the bar leaves out its own.
  const isHome = ["/", "/kosha", "/shastra", "/krama", "/lipi"].includes(pathname);
  const face = usePageFace();
  const krama = inKrama(pathname);
  const inUnicode = pathname === "/unicode" || pathname.startsWith("/unicode/");
  // The pillar the page is in, which the bar names: /lipi and the Unicode pages are প্রত্নলিপি's. A page of প্রত্ন as a
  // whole (feedback, the glyph) is in none, and the bar names প্রত্ন.
  const whole = pathname !== "/" && pillarOf(pathname) === null;
  const lipi = pillarOf(pathname) === "lipi";
  const pillar: Pillar | null = whole ? null : krama ? "krama" : lipi ? "lipi" : face;
  // On the homepage with no face's tab chosen, the page is all of প্রত্ন's, and no one face's links show; the Unicode
  // pages have their own.
  const homeFaceChosen = useHomeFaceChosen();
  const nav = krama ? KRAMA_NAV : whole || lipi || (pathname === "/" && !homeFaceChosen) ? [] : NAV[face];
  // Requests for a new name are প্রত্নকোষ's, so the button offers them only there; elsewhere it's feedback alone.
  const requests = pillarOf(pathname) === "kosha" || (pathname === "/" && homeFaceChosen && face === "kosha");

  return (
    // Pinned to the top while the page scrolls, so the way home and the menu are always in reach.
    <header className="sticky top-0 z-30 flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b border-stone-200 bg-[var(--color-ground)] px-3 text-xs text-stone-600 dark:border-stone-800 dark:text-stone-400 sm:gap-4 sm:px-6 md:text-sm">
      {/* The same mark on every page, leading home, and the name of the pillar this page is in, which opens the others. */}
      <div className="flex shrink-0 items-center gap-1.5">
        <Link
          href="/"
          aria-label={lang === "bn" ? "প্রত্ন, প্রথম পাতা" : "Pratna, home"}
          title={lang === "bn" ? "প্রত্ন, প্রথম পাতা" : "Pratna, home"}
          className="inline-flex h-11 shrink-0 items-center text-accent focus-visible:-outline-offset-2"
        >
          <span className="brand-mark inline-flex">
            <span className="brand-default inline-flex">
              <AncientGlyph weight="small" size={18} />
            </span>
          </span>
        </Link>
        {/* The homepage and the faces' own pages have the name in large letters already, and the tabs, above the search. */}
        {!isHome && <PillarMenu current={pillar} links={nav.length > 1 ? nav : []} />}
      </div>

      {/* More than one link ran off a phone's bar, cut mid-word, so there they're in the name's menu instead (but not
          on the pillars' own pages, which have no menu). */}
      <nav className={`${nav.length > 1 && !isHome ? "hidden sm:flex" : "flex"} min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] sm:gap-3`}>
        {nav.map((link) => (
          <NavLink key={link.href} href={link.href} bn={link.bn} en={link.en} exact={link.href === "/shastra"} className={NAV_LINK} />
        ))}
      </nav>

      {!isHome && <CompactSearch face={face} showModes={SHASTRA_LISTED || face === "shastra"} />}

      {/* An icon on phones, where a label would push the nav links off the bar. */}
      <Link
        href="/feedback"
        onClick={(event) => openEntryDialog(event, "feedback")}
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-accent text-accent transition-colors hover:bg-accent hover:text-ground sm:w-auto sm:px-2"
      >
        <MessageSquarePlus aria-hidden="true" className="h-4 w-4 sm:hidden" />
        <span className="sr-only sm:not-sr-only">
          {requests ? <T bn="মতামত / অনুরোধ" en="Feedback / Request" /> : <T bn="মতামত" en="Feedback" />}
        </span>
      </Link>

      <div className="-mr-1 flex shrink-0 items-center">
        {/* The Unicode map and inspector, a tool for both faces rather than a part of either: its "UNi" mark, in the text colour. */}
        <Link
          href="/unicode"
          aria-label={lang === "bn" ? "ইউনিকোড" : "Unicode"}
          aria-current={inUnicode ? "page" : undefined}
          title={lang === "bn" ? "ইউনিকোড: অক্ষরের মানচিত্র ও পরিদর্শক" : "Unicode: the character map and inspector"}
          className={`${TOOL} ${inUnicode ? "text-accent" : ""}`}
        >
          <UnicodeLogo className="h-[18px] w-auto" />
        </Link>
        <LangSwitch />
        <button type="button" onClick={toggleTheme} aria-label={lang === "bn" ? "থিম বদলান" : "Toggle theme"} className={`theme-toggle ${TOOL}`}>
          <Moon className="h-4 w-4 dark:hidden" />
          <Sun className="hidden h-4 w-4 dark:block" />
        </button>
      </div>
    </header>
  );
}
