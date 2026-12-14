"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import chart from "@/data/ipa-chart.json";
import detailedChart from "@/data/ipa-detailed.json";
import { useLang } from "@/components/i18n/LanguageProvider";
import { toBnDigits } from "@/lib/format";

/*
 * The IPA charts, in two views that share their parts: one vowel chart drawing, one table style for the
 * consonants, one card for lists of symbols, one header per section. The simple view is the IPA's own chart
 * (2015); the detailed one follows Wikipedia's charts with audio, every symbol they show, recordings or not.
 * Pressing a symbol plays its recording and shows it in the bar that stays at the top; a symbol without a
 * recording says so there.
 */

interface Sound {
  id?: string;
  symbol: string;
  name: string;
  nameBn: string;
  audio: string;
}

/* Every sound, by id and by symbol. The simple chart's come first, so a symbol in both keeps its recording. */
const SOUNDS = new Map<string, Sound>();
const remember = (sound: Sound) => {
  if (!SOUNDS.has(sound.symbol)) SOUNDS.set(sound.symbol, sound);
  if (sound.id && !SOUNDS.has(sound.id)) SOUNDS.set(sound.id, sound);
};
chart.sounds.forEach(remember);
detailedChart.vowelsGrid.forEach((row) => [...row.front, ...row.central, ...row.back].forEach(remember));
detailedChart.pulmonicRows.forEach((row) => row.cells.forEach((cell) => cell.sounds.forEach(remember)));
detailedChart.coarticulated.forEach((group) => group.sounds.forEach(remember));
detailedChart.nonpulmonic.forEach((group) => group.sounds.forEach(remember));
const UNIQUE = new Set(SOUNDS.values());

/* ------------------------------------------------------------------ */
/* The vowel chart: one drawing, 720 × 460, for both views             */
/* ------------------------------------------------------------------ */
const W = 720;
const H = 460;
const TOP = 50;
const BOTTOM = 410;
/** The chart's front edge slopes in from (150, 50) to (400, 410). */
const frontEdge = (y: number) => 150 + ((y - TOP) * 250) / (BOTTOM - TOP);
const ROWS = { close: 50, nearclose: 110, closemid: 170, mid: 230, openmid: 290, nearopen: 350, open: 410 };

/** Where each vowel position stands, as [x, y]; a pair stands unrounded left of rounded. */
const SLOTS: Record<string, [number, number]> = {
  close_front: [frontEdge(ROWS.close), ROWS.close],
  close_central: [400, ROWS.close],
  close_back: [650, ROWS.close],
  nearclose_nearfront: [265, ROWS.nearclose],
  nearclose_nearback: [575, ROWS.nearclose],
  closemid_front: [frontEdge(ROWS.closemid), ROWS.closemid],
  closemid_central: [442, ROWS.closemid],
  closemid_back: [650, ROWS.closemid],
  mid_front: [frontEdge(ROWS.mid), ROWS.mid],
  mid_central: [463, ROWS.mid],
  mid_back: [650, ROWS.mid],
  openmid_front: [frontEdge(ROWS.openmid), ROWS.openmid],
  openmid_central: [483, ROWS.openmid],
  openmid_back: [650, ROWS.openmid],
  nearopen_front: [358, ROWS.nearopen],
  nearopen_central: [504, ROWS.nearopen],
  open_front: [frontEdge(ROWS.open), ROWS.open],
  open_central: [525, ROWS.open],
  open_back: [650, ROWS.open],
};

/** The detailed chart's vowels, by position, from Wikipedia's chart. */
const DETAILED_VOWELS: Array<[string, string[]]> = [
  ["close_front", ["i", "y"]],
  ["close_central", ["ɨ", "ʉ"]],
  ["close_back", ["ɯ", "u"]],
  ["nearclose_nearfront", ["ɪ", "ʏ"]],
  ["nearclose_nearback", ["ʊ"]],
  ["closemid_front", ["e", "ø"]],
  ["closemid_central", ["ɘ", "ɵ"]],
  ["closemid_back", ["ɤ", "o"]],
  ["mid_front", ["e̞", "ø̞"]],
  ["mid_central", ["ə"]],
  ["mid_back", ["ɤ̞", "o̞"]],
  ["openmid_front", ["ɛ", "œ"]],
  ["openmid_central", ["ɜ", "ɞ"]],
  ["openmid_back", ["ʌ", "ɔ"]],
  ["nearopen_front", ["æ"]],
  ["nearopen_central", ["ɐ"]],
  ["open_front", ["a", "ɶ"]],
  ["open_central", ["ä"]],
  ["open_back", ["ɑ", "ɒ"]],
];

/* ------------------------------------------------------------------ */
/* Labels                                                              */
/* ------------------------------------------------------------------ */
const LABELS = {
  bn: {
    searchPlaceholder: "চিহ্ন বা ধ্বনির নাম দিয়ে খুঁজুন…",
    searchLabel: "ধ্বনি খুঁজুন",
    matchesFound: (n: number) => `${toBnDigits(n)}টি ধ্বনি মিলেছে`,
    clearSearch: "মুছুন",
    currentSound: "নির্বাচিত ধ্বনি",
    idleSound: "শুনতে ছকের যেকোনো চিহ্নে চাপুন।",
    nowPlaying: "বাজছে",
    play: "শুনুন",
    stop: "থামান",
    copySymbol: "চিহ্ন কপি করুন",
    copied: "কপি হয়েছে",
    noRecording: "এই ধ্বনির রেকর্ডিং নেই।",
    audioUnavailable: "রেকর্ডিংটি এখন বাজানো গেল না।",
    vowels: "স্বরধ্বনি",
    vowelNote: "জোড়ায় থাকা চিহ্নের ডানেরটি বর্তুল (ঠোঁট গোল করে উচ্চারিত) স্বরধ্বনি।",
    vowelCols: ["সম্মুখ", "কেন্দ্র", "পশ্চাৎ"],
    heights: { close: "সংবৃত", nearclose: "প্রায়-সংবৃত", closemid: "সংবৃত-মধ্য", mid: "মধ্য", openmid: "বিবৃত-মধ্য", nearopen: "প্রায়-বিবৃত", open: "বিবৃত" },
    pulmonic: "ফুসফুসীয় ব্যঞ্জনধ্বনি",
    consonantNote: "এক ঘরে দুটি চিহ্ন থাকলে বাঁয়েরটি অঘোষ, ডানেরটি ঘোষ। ধূসর দাগকাটা ঘর এমন উচ্চারণ, যা অসম্ভব বলে গণ্য।",
    detailedConsonantNote: "এক ঘরে দুটি চিহ্ন থাকলে বাঁয়েরটি অঘোষ, ডানেরটি ঘোষ।",
    places: ["উভয়ৌষ্ঠ্য", "দন্তৌষ্ঠ্য", "দন্ত্য", "দন্তমূলীয়", "পশ্চাৎ দন্তমূলীয়", "মূর্ধন্য", "তালব্য", "জিহ্বামূলীয়", "অলিজিহ্ব্য", "গলনালীয়", "কণ্ঠনালীয়"],
    manners: ["স্পর্শ", "নাসিক্য", "কম্পন", "তাড়ন", "উষ্ম", "পার্শ্বিক উষ্ম", "অন্তঃস্থ", "পার্শ্বিক অন্তঃস্থ"],
    nonpulmonic: "অফুসফুসীয় ব্যঞ্জনধ্বনি",
    clicks: "শীৎকার",
    implosives: "ঘোষ অন্তঃস্ফোটী",
    ejectives: "বহিঃস্ফোটী",
    otherSymbols: "অন্যান্য চিহ্নসমূহ",
    otherAndAffricates: "অন্যান্য চিহ্ন ও ঘৃষ্ট ধ্বনি",
    affricates: "ঘৃষ্ট ব্যঞ্জনধ্বনি ও যুগ্মোচ্চারণ",
    coarticulated: "যুগ্ম-উচ্চারিত ব্যঞ্জনধ্বনি",
    clickNote: "সারিতে শীৎকারের পেছনের মুক্তি (জিহ্বামূলে বা অলিজিহ্বায়; অঘোষ, ঘোষ বা নাসিক্য), কলামে সামনের স্থান।",
    clickSeries: { k: "অঘোষ", ɡ: "ঘোষ", ŋ: "নাসিক্য", q: "অলিজিহ্ব্য অঘোষ", ɢ: "অলিজিহ্ব্য ঘোষ", ɴ: "অলিজিহ্ব্য নাসিক্য" },
    clickPlaces: { "ʘ": "উভয়ৌষ্ঠ্য", "ǀ": "দন্ত্য", "ǃ": "দন্তমূলীয়", "𝼊": "মূর্ধন্য", "ǂ": "তালব্য", "ǁ": "পার্শ্বিক" },
    diacritics: "বিশেষক ধ্বনিচিহ্নসমূহ",
    suprasegmentals: "অধিখণ্ডীয় চিহ্নসমূহ ও সুর",
    notationNote: "এগুলো ধ্বনির রূপ, স্বরাঘাত বা সুর বোঝায়। চাপলে চিহ্নটি কপি হবে।",
    count: (n: number) => `${toBnDigits(n)}টি`,
    sourceNote: "রেকর্ডিং: Peter Isotalo, Denelson83, UCLA Phonetics Lab Archive 2003, Halibutt, Pmx, Octane প্রমুখ, উইকিমিডিয়া কমন্স থেকে।",
    downloadManifest: "অডিওর উৎস ও লাইসেন্স",
    officialChart: "IPA চার্ট © ২০১৫ আন্তর্জাতিক ধ্বনিতাত্ত্বিক সমিতি",
    license: "চার্টের রূপান্তর · CC BY-SA 3.0",
  },
  en: {
    searchPlaceholder: "Search by symbol or name…",
    searchLabel: "Search sounds",
    matchesFound: (n: number) => `${n} ${n === 1 ? "sound" : "sounds"} found`,
    clearSearch: "Clear",
    currentSound: "Selected sound",
    idleSound: "Press any symbol in the chart to hear it.",
    nowPlaying: "Playing",
    play: "Play",
    stop: "Stop",
    copySymbol: "Copy symbol",
    copied: "Copied",
    noRecording: "There's no recording of this sound.",
    audioUnavailable: "The recording couldn't be played just now.",
    vowels: "Vowels",
    vowelNote: "Where symbols come in pairs, the one on the right is a rounded vowel.",
    vowelCols: ["Front", "Central", "Back"],
    heights: { close: "Close", nearclose: "Near-close", closemid: "Close-mid", mid: "Mid", openmid: "Open-mid", nearopen: "Near-open", open: "Open" },
    pulmonic: "Pulmonic consonants",
    consonantNote: "Where symbols come in pairs, the one on the left is voiceless and the one on the right voiced. Hatched cells are articulations judged impossible.",
    detailedConsonantNote: "Where symbols come in pairs, the one on the left is voiceless and the one on the right voiced.",
    places: ["Bilabial", "Labiodental", "Dental", "Alveolar", "Postalveolar", "Retroflex", "Palatal", "Velar", "Uvular", "Pharyngeal", "Glottal"],
    manners: ["Plosive", "Nasal", "Trill", "Tap or flap", "Fricative", "Lateral fricative", "Approximant", "Lateral approximant"],
    nonpulmonic: "Non-pulmonic consonants",
    clicks: "Clicks",
    implosives: "Voiced implosives",
    ejectives: "Ejectives",
    otherSymbols: "Other symbols",
    otherAndAffricates: "Other symbols and affricates",
    affricates: "Affricates and double articulations",
    coarticulated: "Co-articulated consonants",
    clickNote: "Rows give the click's rear release (velar or uvular; tenuis, voiced or nasal), columns its front place.",
    clickSeries: { k: "Tenuis", ɡ: "Voiced", ŋ: "Nasal", q: "Uvular tenuis", ɢ: "Uvular voiced", ɴ: "Uvular nasal" },
    clickPlaces: { "ʘ": "Bilabial", "ǀ": "Dental", "ǃ": "Alveolar", "𝼊": "Retroflex", "ǂ": "Palatal", "ǁ": "Lateral" },
    diacritics: "Diacritics",
    suprasegmentals: "Suprasegmentals and tones",
    notationNote: "These mark a sound's quality, stress or tone. Press one to copy it.",
    count: (n: number) => String(n),
    sourceNote: "Recordings by Peter Isotalo, Denelson83, the UCLA Phonetics Lab Archive 2003, Halibutt, Pmx, Octane and others, from Wikimedia Commons.",
    downloadManifest: "Audio sources and licences",
    officialChart: "IPA Chart © 2015 International Phonetic Association",
    license: "Chart adaptation · CC BY-SA 3.0",
  },
};
type Labels = (typeof LABELS)["bn"];

/* ------------------------------------------------------------------ */
/* Shared pieces                                                       */
/* ------------------------------------------------------------------ */
const BORDER = "border-stone-200 dark:border-stone-800";
const HEAD_CELL = `border-r ${BORDER} bg-stone-100 p-1.5 text-center font-normal text-stone-700 dark:bg-stone-900 dark:text-stone-300`;
// The row names (and the corner above them) stay in view while a wide table is scrolled sideways, as on phones, so
// they need solid backgrounds (the dark one is stone-900 at 40% over the ground) and their own rule on the right,
// which the table's collapsed borders don't give a stuck cell.
const STICKY = "sticky left-0 z-10 shadow-[inset_-1px_0_0_theme(colors.stone.200)] dark:shadow-[inset_-1px_0_0_theme(colors.stone.800)]";
const ROW_HEAD = `${STICKY} border-r ${BORDER} bg-stone-50 p-2 text-left font-normal text-stone-700 dark:bg-[#161413] dark:text-stone-300`;

function SectionHeader({ id, title, count, note }: { id: string; title: string; count?: string; note?: string }) {
  return (
    <div className="mb-4">
      <div className={`flex items-baseline justify-between gap-4 border-b ${BORDER} pb-1`}>
        <h2 id={id} className="scroll-mt-32 font-bengali text-2xl font-normal">
          {title}
        </h2>
        {count && <span className="shrink-0 text-xs text-muted">{count}</span>}
      </div>
      {note && <p className="mt-2 text-xs leading-relaxed text-muted">{note}</p>}
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={`border ${BORDER} p-3`}>
      <h3 className={`mb-2 border-b ${BORDER} pb-1 text-sm text-accent`}>{title}</h3>
      <div className="grid grid-cols-1 gap-1">{children}</div>
    </div>
  );
}

/** The vowel chart: lines, the place and height labels, and each vowel at its position. */
function VowelChart({ positions, detailed, t, render }: { positions: Array<[string, string[]]>; detailed: boolean; t: Labels; render: (key: string) => ReactNode }) {
  const at = (x: number, y: number) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` });
  return (
    <div className={`overflow-x-auto border ${BORDER} p-3`}>
      <div className="relative mx-auto aspect-[720/460] w-full min-w-[560px] max-w-[720px]">
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full text-stone-300 dark:text-stone-700" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
          <polygon points={`150,${TOP} 650,${TOP} 650,${BOTTOM} 400,${BOTTOM}`} />
          <line x1={frontEdge(ROWS.closemid)} y1={ROWS.closemid} x2="650" y2={ROWS.closemid} />
          <line x1={frontEdge(ROWS.openmid)} y1={ROWS.openmid} x2="650" y2={ROWS.openmid} />
          <line x1="400" y1={TOP} x2="525" y2={BOTTOM} />
          {detailed && <line x1={frontEdge(ROWS.mid)} y1={ROWS.mid} x2="650" y2={ROWS.mid} strokeDasharray="4 4" />}
        </svg>
        {[150, 400, 650].map((x, i) => (
          <span key={x} className="absolute -translate-x-1/2 text-xs text-muted" style={at(x, 14)}>
            {t.vowelCols[i]}
          </span>
        ))}
        {(Object.keys(ROWS) as Array<keyof typeof ROWS>).map((row) => (
            <span
              key={row}
              className="absolute -translate-y-1/2 whitespace-nowrap text-right text-[11px] text-muted"
              style={{ top: `${(ROWS[row] / H) * 100}%`, right: `${100 - ((frontEdge(ROWS[row]) - 52) / W) * 100}%` }}
            >
              {t.heights[row]}
            </span>
          ))}
        {positions.map(([slot, keys]) => {
          const [x, y] = SLOTS[slot];
          return (
            <div key={slot} className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 items-center gap-0.5 bg-[var(--color-ground)] px-0.5" style={at(x, y)}>
              {keys.map((key) => render(key))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** A row of notation marks (diacritics, stress and tone) that copy themselves when pressed. */
function Marks({ items, lang, copied, onCopy, t }: { items: Array<{ symbol: string; bn: string; en: string }>; lang: "bn" | "en"; copied: string | null; onCopy: (symbol: string) => void; t: Labels }) {
  return (
    <ul className={`grid grid-cols-1 border-l border-t ${BORDER} sm:grid-cols-2 md:grid-cols-3`}>
      {items.map((item) => (
        <li key={item.symbol} className={`border-b border-r ${BORDER}`}>
          <button type="button" onClick={() => onCopy(item.symbol)} title={`${item.symbol} — ${item[lang]}`} className="group flex w-full items-center gap-3 p-2.5 text-left transition-colors hover:bg-stone-100 dark:hover:bg-stone-900">
            <span className="ipa-symbol min-w-8 shrink-0 text-center text-xl text-accent">{item.symbol}</span>
            <span className="flex-1 text-xs leading-snug text-stone-700 dark:text-stone-300">
              {item[lang]}
              {copied === item.symbol && <span className="ml-2 text-[10px] text-accent">{t.copied}</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* The charts                                                          */
/* ------------------------------------------------------------------ */
export default function IPAChart() {
  const { lang } = useLang();
  const t = LABELS[lang];
  const [selected, setSelected] = useState<Sound | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [copiedSound, setCopiedSound] = useState(false);
  const [copiedMark, setCopiedMark] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(
    () => () => {
      audioRef.current?.pause();
      audioRef.current = null;
    },
    []
  );

  async function play(sound: Sound) {
    audioRef.current?.pause();
    setSelected(sound);
    setError(false);
    setCopiedSound(false);
    if (playing === sound.symbol) {
      setPlaying(null);
      return;
    }
    if (!sound.audio) {
      setPlaying(null);
      return;
    }
    const player = new Audio(sound.audio);
    audioRef.current = player;
    player.onended = () => audioRef.current === player && setPlaying(null);
    player.onerror = () => {
      if (audioRef.current !== player) return;
      setError(true);
      setPlaying(null);
    };
    try {
      await player.play();
      if (audioRef.current === player) setPlaying(sound.symbol);
    } catch {
      if (audioRef.current !== player) return;
      setPlaying(null);
      setError(true);
    }
  }

  const needle = query.trim().toLowerCase();
  const matches = useMemo(
    () => (sound: Sound) => !needle || `${sound.symbol} ${sound.name} ${sound.nameBn}`.toLowerCase().includes(needle),
    [needle]
  );
  const matchCount = useMemo(() => [...UNIQUE].filter(matches).length, [matches]);

  async function copy(text: string, current = false) {
    try {
      await navigator.clipboard.writeText(text);
      if (current) {
        setCopiedSound(true);
        setTimeout(() => setCopiedSound(false), 2000);
      } else {
        setCopiedMark(text);
        setTimeout(() => setCopiedMark(null), 2000);
      }
    } catch {
      // The clipboard can be blocked; nothing to do.
    }
  }

  /** A symbol, as a button that plays it; `named` shows its name beside it, for lists. */
  function symbol(key: string | null | undefined, named = false) {
    const sound = key ? SOUNDS.get(key) : undefined;
    if (!sound) return null;
    const name = lang === "bn" ? sound.nameBn : sound.name;
    const isSelected = selected?.symbol === sound.symbol;
    const isPlaying = playing === sound.symbol;
    const dimmed = !matches(sound);
    return (
      <button
        type="button"
        key={sound.symbol}
        onClick={() => void play(sound)}
        disabled={dimmed}
        aria-pressed={isSelected}
        aria-label={`${sound.symbol} · ${name}${sound.audio ? "" : ` · ${t.noRecording}`}`}
        title={`${sound.symbol} — ${name}${sound.audio ? "" : ` (${t.noRecording})`}`}
        className={[
          "select-none border transition-colors",
          named ? "flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left" : "inline-flex h-8 min-w-8 items-center justify-center px-1",
          isPlaying
            ? "border-accent bg-accent text-ground"
            : isSelected
              ? "border-accent text-accent"
              : `${named ? BORDER : "border-transparent"} hover:border-accent hover:text-accent`,
          sound.audio ? "" : "text-muted",
          dimmed ? "pointer-events-none opacity-15" : "",
        ].join(" ")}
      >
        <span className="ipa-symbol text-lg">{sound.symbol}</span>
        {named && <span className="truncate text-xs text-muted">{name}</span>}
      </button>
    );
  }

  /* The simple chart's non-pulmonic table, by column. */
  const nonpulmonic = [0, 1, 2].map((column) => chart.nonpulmonic.map((row) => row[column]).filter(Boolean) as string[]);
  /* The detailed chart's clicks, as a grid: rear release by row, front place by column. */
  const clickGroup = detailedChart.nonpulmonic.find((group) => group.category === "Clicks");
  const clickPlaces = Object.keys(t.clickPlaces);
  const clickRows = Object.keys(t.clickSeries) as Array<keyof Labels["clickSeries"]>;
  const clickOf = (release: string, place: string) => clickGroup?.sounds.find((sound) => sound.symbol.replace(/͡/g, "") === `${release}${place}`)?.symbol;
  const otherClicks = clickGroup?.sounds.filter((sound) => !clickRows.some((release) => clickPlaces.some((place) => sound.symbol.replace(/͡/g, "") === `${release}${place}`))) ?? [];
  const countOf = (n: number) => t.count(n);
  const pulmonicCount = detailedChart.pulmonicRows.reduce((sum, row) => sum + row.cells.reduce((s, cell) => s + cell.sounds.length, 0), 0);

  return (
    <div className="space-y-12">
      {/* Search */}
      <div className={`flex flex-col justify-between gap-3 border-b ${BORDER} pb-4 sm:flex-row sm:items-center`}>
        <label className="relative max-w-md flex-1">
          <span className="sr-only">{t.searchLabel}</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={100}
            placeholder={t.searchPlaceholder}
            className="h-9 w-full border border-stone-300 bg-transparent px-3 text-sm outline-none transition-colors placeholder:text-muted focus:border-accent dark:border-stone-700 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label={t.clearSearch} className="absolute right-1 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center text-xs text-muted hover:text-accent">
              ✕
            </button>
          )}
        </label>
        {needle && <p className="shrink-0 text-xs text-muted">{t.matchesFound(matchCount)}</p>}
      </div>

      {/* The listening bar, which stays in view */}
      <div className={`sticky top-11 z-20 -mx-4 flex flex-wrap items-center justify-between gap-4 border-b ${BORDER} bg-[var(--color-ground)] px-4 py-3 sm:-mx-6 sm:px-6`} aria-live="polite">
        <div className="flex min-w-0 items-center gap-3">
          {selected ? (
            <>
              <span className="ipa-symbol inline-flex h-11 min-w-11 shrink-0 items-center justify-center border border-accent px-1 text-2xl text-accent">{selected.symbol}</span>
              <div className="min-w-0 leading-tight">
                <p className="text-xs text-accent">
                  {playing === selected.symbol ? t.nowPlaying : t.currentSound}
                  {playing === selected.symbol && <span aria-hidden="true" className="ml-2 inline-block h-2 w-2 animate-pulse bg-accent" />}
                </p>
                <p className="mt-0.5 truncate text-sm">{lang === "bn" ? selected.nameBn : selected.name}</p>
                <p className="truncate text-xs text-muted">{selected.audio ? (lang === "bn" ? selected.name : selected.nameBn) : t.noRecording}</p>
              </div>
            </>
          ) : (
            <p className="text-xs text-muted">{t.idleSound}</p>
          )}
          {error && <p className="text-xs text-accent">{t.audioUnavailable}</p>}
        </div>
        {selected && (
          <div className="flex shrink-0 items-center gap-2">
            {selected.audio && (
              <button type="button" onClick={() => void play(selected)} className="inline-flex h-8 items-center border border-accent px-3 text-xs text-accent transition-colors hover:bg-accent hover:text-ground">
                {playing === selected.symbol ? t.stop : t.play}
              </button>
            )}
            <button type="button" onClick={() => void copy(selected.symbol, true)} className="inline-flex h-8 items-center border border-stone-300 px-3 text-xs transition-colors hover:border-accent hover:text-accent dark:border-stone-700">
              {copiedSound ? t.copied : t.copySymbol}
            </button>
          </div>
        )}
      </div>

      {/* ── Simple: the IPA's own chart ─────────────────────────── */}
      <div className="view-simple space-y-12">
        <section>
          <SectionHeader id="vowels" title={t.vowels} count={countOf(chart.vowels.reduce((sum, each) => sum + each.sounds.length, 0))} note={t.vowelNote} />
          <VowelChart positions={chart.vowels.map((each) => [each.position, each.sounds])} detailed={false} t={t} render={(key) => symbol(key)} />
        </section>

        <section>
          <SectionHeader id="pulmonic" title={t.pulmonic} note={t.consonantNote} />
          <div className={`overflow-x-auto border ${BORDER}`}>
            <table className="ipa-table text-xs">
              <thead>
                <tr className={`border-b ${BORDER}`}>
                  <th scope="col" className={`${HEAD_CELL} ${STICKY}`} />
                  {t.places.map((place) => (
                    <th key={place} colSpan={2} scope="colgroup" className={HEAD_CELL}>
                      {place}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {chart.pulmonic.map((row, i) => (
                  <tr key={row.name} className={`border-b ${BORDER} last:border-b-0`}>
                    <th scope="row" className={ROW_HEAD}>
                      {t.manners[i]}
                    </th>
                    {row.cells.map((cell, j) => (
                      <td key={j} colSpan={cell.span} className={`border-r ${BORDER} last:border-r-0 ${cell.impossible ? "ipa-impossible" : ""}`}>
                        {cell.impossible ? null : symbol(cell.sound)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <SectionHeader id="non-pulmonic" title={t.nonpulmonic} />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[t.clicks, t.implosives, t.ejectives].map((title, i) => (
              <Card key={title} title={title}>
                {nonpulmonic[i].map((id) => symbol(id, true))}
              </Card>
            ))}
          </div>
        </section>

        <section>
          <SectionHeader id="other-symbols" title={t.otherAndAffricates} />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card title={t.otherSymbols}>{chart.other.map((id) => symbol(id, true))}</Card>
            <Card title={t.affricates}>{chart.affricates.map((id) => symbol(id, true))}</Card>
          </div>
        </section>
      </div>

      {/* ── Detailed: Wikipedia's charts, every symbol ──────────── */}
      <div className="view-detailed space-y-12">
        <section>
          <SectionHeader id="vowels-detailed" title={t.vowels} count={countOf(DETAILED_VOWELS.reduce((sum, [, each]) => sum + each.length, 0))} note={t.vowelNote} />
          <VowelChart positions={DETAILED_VOWELS} detailed t={t} render={(key) => symbol(key)} />
        </section>

        <section>
          <SectionHeader id="pulmonic-detailed" title={t.pulmonic} count={countOf(pulmonicCount)} note={t.detailedConsonantNote} />
          <div className={`overflow-x-auto border ${BORDER}`}>
            <table className="ipa-detailed-table text-xs">
              <thead>
                <tr className={`border-b ${BORDER}`}>
                  <th scope="col" className={`${HEAD_CELL} ${STICKY}`} />
                  {detailedChart.pulmonicPlaces.map((place) => (
                    <th key={place.id} colSpan={2} scope="colgroup" className={`${HEAD_CELL} last:border-r-0`}>
                      {lang === "bn" ? place.bn : place.en}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {detailedChart.pulmonicRows.map((row) => (
                  <tr key={row.manner} className={`border-b ${BORDER} last:border-b-0`}>
                    <th scope="row" className={ROW_HEAD}>
                      {lang === "bn" ? row.mannerBn : row.manner}
                    </th>
                    {row.cells.map((cell, i) => (
                      <td key={i} colSpan={cell.colspan} className={`border-r ${BORDER} p-1 last:border-r-0`}>
                        <div className={`flex items-center gap-0.5 ${cell.sounds.length > 1 ? "justify-between" : "justify-center"}`}>{cell.sounds.map((sound) => symbol(sound.symbol))}</div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <SectionHeader id="coarticulated" title={t.coarticulated} count={countOf(detailedChart.coarticulated.reduce((sum, group) => sum + group.sounds.length, 0))} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {detailedChart.coarticulated.map((group) => (
              <Card key={group.manner} title={lang === "bn" ? group.mannerBn : group.manner}>
                {group.sounds.map((sound) => symbol(sound.symbol, true))}
              </Card>
            ))}
          </div>
        </section>

        <section>
          <SectionHeader id="non-pulmonic-detailed" title={t.nonpulmonic} count={countOf(detailedChart.nonpulmonic.reduce((sum, group) => sum + group.sounds.length, 0))} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {detailedChart.nonpulmonic
              .filter((group) => group.category !== "Clicks")
              .map((group) => (
                <Card key={group.category} title={lang === "bn" ? group.categoryBn : group.category}>
                  {group.sounds.map((sound) => symbol(sound.symbol, true))}
                </Card>
              ))}
          </div>
          <h3 className="mb-2 mt-8 text-sm text-accent">{t.clicks}</h3>
          <p className="mb-3 text-xs text-muted">{t.clickNote}</p>
          <div className={`overflow-x-auto border ${BORDER}`}>
            <table className="w-full min-w-[560px] text-xs">
              <thead>
                <tr className={`border-b ${BORDER}`}>
                  <th scope="col" className={`${HEAD_CELL} ${STICKY}`} />
                  {clickPlaces.map((place) => (
                    <th key={place} scope="col" className={`${HEAD_CELL} last:border-r-0`}>
                      {t.clickPlaces[place as keyof Labels["clickPlaces"]]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {clickRows.map((release) => (
                  <tr key={release} className={`border-b ${BORDER} last:border-b-0`}>
                    <th scope="row" className={ROW_HEAD}>
                      {t.clickSeries[release]}
                    </th>
                    {clickPlaces.map((place) => (
                      <td key={place} className={`h-11 border-r ${BORDER} p-1 text-center last:border-r-0`}>
                        {symbol(clickOf(release, place))}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {otherClicks.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{otherClicks.map((sound) => symbol(sound.symbol, true))}</div>}
        </section>
      </div>

      {/* ── Both views: diacritics, stress and tone ─────────────── */}
      <section>
        <SectionHeader id="diacritics" title={t.diacritics} count={countOf(chart.diacritics.length)} note={t.notationNote} />
        <Marks items={chart.diacritics} lang={lang} copied={copiedMark} onCopy={(mark) => void copy(mark)} t={t} />
      </section>
      <section>
        <SectionHeader id="suprasegmentals" title={t.suprasegmentals} count={countOf(chart.prosody.length)} note={t.notationNote} />
        <Marks items={chart.prosody} lang={lang} copied={copiedMark} onCopy={(mark) => void copy(mark)} t={t} />
      </section>

      <footer className={`space-y-2 border-t ${BORDER} pt-6 text-xs leading-relaxed text-muted`}>
        <p>{t.sourceNote}</p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <a href="/assets/audio/ipa/manifest.json" className="text-accent underline underline-offset-2 hover:no-underline" target="_blank" rel="noreferrer">
            {t.downloadManifest}
          </a>
          <span aria-hidden="true">·</span>
          <a href="https://www.internationalphoneticassociation.org/content/full-ipa-chart" className="text-accent underline underline-offset-2 hover:no-underline" target="_blank" rel="noreferrer">
            {t.officialChart}
          </a>
          <span aria-hidden="true">·</span>
          <a href="https://creativecommons.org/licenses/by-sa/3.0/" className="text-accent underline underline-offset-2 hover:no-underline" target="_blank" rel="noreferrer">
            {t.license}
          </a>
        </p>
      </footer>
    </div>
  );
}
