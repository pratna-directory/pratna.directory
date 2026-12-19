"use client";

import { useEffect, useLayoutEffect, useMemo, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import { Check, Copy, Plus, Share2, X } from "lucide-react";
import T from "@/components/i18n/T";
import { plainText } from "@/lib/shastra/markup";
import { toBnDigits } from "@/lib/format";
import { getScriptProfile } from "@/lib/scripts/registry";
import { HANDS, ON_DEMAND_FONTS, onDemandFontStack, onDemandStylesheetUrl } from "@/lib/fonts/onDemand";
import { FONT_MENUS, MENU_NAMES, SITE_COVERAGE, SITE_FONT, fontChoice, menuKey, type FontChoice } from "@/lib/fonts/choices";
import { romanToDeva } from "@/lib/shastra/iast";
import { showSanskrit, type SanskritScript, type VaMode } from "@/lib/shastra/indic";
import { layersOf, transliterate } from "@/lib/shastra/translit";
import type { SegmentKind, ShastraSegment, ShastraVersion } from "@/lib/shastra/types";
import type { ISO15924ScriptCode } from "@/types/pratnakosha";
import MarkupText from "./MarkupText";

// Loaded the first time someone makes a picture of a verse, not with every chapter.
const VerseCardDialog = dynamic(() => import("./VerseCardDialog"), { ssr: false });

const SANSKRIT_KEY = "pratnakosha-shastra-sanskrit";
/** Whether verses an edition leaves out, filled in from a later text (the Textus Receptus), are shown. */
const LATER_KEY = "pratnakosha-shastra-later";
/** The font picked for each script, on every reading page: a script's code, and its choice's id. */
const FONTS_KEY = "pratnakosha-shastra-fonts";

const SCRIPTS: Array<{ id: SanskritScript; bn: string; en: string; title: string; code: ISO15924ScriptCode; lang: string }> = [
  { id: "beng", bn: "বাংলা", en: "Bengali", title: "Bengali script", code: "Beng", lang: "sa-Beng" },
  { id: "deva", bn: "দেবনাগরী", en: "Devanagari", title: "Devanagari, as the source has it", code: "Deva", lang: "sa" },
];

const VA_MODES: Array<{ id: VaMode; bn: string; en: string; title: string }> = [
  { id: "va", bn: "ৱ", en: "ৱ", title: "ৱ everywhere: व and ब stay apart" },
  { id: "mixed", bn: "ৱ, ফলায় ব", en: "ৱ, ব in conjuncts", title: "ৱ, but ব-phalā in conjuncts; a real ba-phalā is kept apart" },
  { id: "ba", bn: "ব", en: "ব", title: "ব everywhere, as Bengali usually writes Sanskrit" },
  // The button shows Assamese ra, which looks the same, since few fonts have the Unicode 18 letter yet.
  { id: "altba", bn: "ৰ", en: "ৰ", title: "ব for va, and Unicode 18's alternate bargiya ba for ba" },
];

/**
 * A row of options joined in one frame, as the site's other switches are (Simple / Detailed): square, and the
 * chosen one filled. With `multiple`, several can be on at once.
 */
export function Segmented<T extends string>({
  label,
  options,
  isOn,
  onPick,
  multiple = false,
}: {
  label: { bn: string; en: string };
  options: Array<{ id: T; bn: string; en: string; title?: string }>;
  isOn: (id: T) => boolean;
  onPick: (id: T) => void;
  multiple?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-muted">
        <T bn={label.bn} en={label.en} />
      </span>
      <div role={multiple ? "group" : "radiogroup"} aria-label={label.en} className="inline-flex flex-wrap border border-stone-300 dark:border-stone-700">
        {options.map((option) => {
          const on = isOn(option.id);
          return (
            <button
              key={option.id}
              type="button"
              {...(multiple ? { "aria-pressed": on } : { role: "radio", "aria-checked": on })}
              title={option.title}
              onClick={() => onPick(option.id)}
              className={`inline-flex h-8 items-center px-2.5 transition-colors ${on ? "bg-accent text-ground" : "text-stone-600 hover:text-accent dark:text-stone-400"}`}
            >
              <T bn={option.bn} en={option.en} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * What comments on the text with a menu of its own above the text rather than a column: the commentaries. Notes
 * have no menu: they come with the texts whose marks they explain (`annotates`), when those are shown.
 */
type Aside = NonNullable<ShastraVersion["comments"]>;
const ASIDES: Array<{ id: Aside; bn: string; en: string }> = [{ id: "commentary", bn: "ব্যাখ্যা", en: "Commentary" }];

/** A menu of what comments on the text (an explanation, a commentary; or the notes), with "none" last. */
function AsideMenu({ label, list, value, onPick }: { label: { bn: string; en: string }; list: ShastraVersion[]; value: string; onPick: (id: string) => void }) {
  const menu = (lang: "bn" | "en") => (
    <select
      key={lang}
      value={value}
      onChange={(event) => onPick(event.target.value)}
      aria-label={label[lang]}
      className={`lang-${lang} h-8 min-w-0 cursor-pointer border border-stone-300 bg-ground px-2 text-sm text-ink hover:border-accent dark:border-stone-700`}
    >
      {list.map((version) => (
        <option key={version.id} value={version.id}>
          {version.label[lang]}
        </option>
      ))}
      <option value="">{lang === "bn" ? "দেখাবেন না" : "Don't show"}</option>
    </select>
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-muted">
        <T bn={label.bn} en={label.en} />
      </span>
      {menu("bn")}
      {menu("en")}
    </div>
  );
}

/**
 * A font menu (src/lib/fonts/choices.ts): the site's own first, then the others, under their headings where there are
 * several kinds.
 */
function FontMenu({ menu, value, onPick }: { menu: string; value: string; onPick: (id: string) => void }) {
  const name = MENU_NAMES[menu] ?? { bn: menu, en: menu };
  const label = { bn: `ফন্ট (${name.bn})`, en: `Font (${name.en})` };
  const site = SITE_FONT[menu];
  // A font's share of the transliteration it shows whole, beside its name: · 97.7%.
  const share = (coverage: number | undefined, lang: "bn" | "en") => {
    if (coverage === undefined) return "";
    const figure = Number.isInteger(coverage) ? String(coverage) : coverage.toFixed(1);
    return ` · ${lang === "bn" ? toBnDigits(figure) : figure}%`;
  };
  const select = (lang: "bn" | "en") => (
    <select
      key={lang}
      value={value}
      onChange={(event) => onPick(event.target.value)}
      aria-label={label[lang]}
      className={`lang-${lang} h-8 min-w-0 max-w-full cursor-pointer border border-stone-300 bg-ground px-2 text-sm text-ink hover:border-accent dark:border-stone-700`}
    >
      <option value="">{lang === "bn" ? `সাইটের: ${site?.bn}${share(SITE_COVERAGE[menu], lang)}` : `The site's: ${site?.en}${share(SITE_COVERAGE[menu], lang)}`}</option>
      {FONT_MENUS[menu]!.map((group, place) => {
        const options = group.fonts.map((font) => (
          <option key={font.id} value={font.id}>
            {font.name}
            {share(font.coverage, lang)}
          </option>
        ));
        return group.label ? (
          <optgroup key={place} label={group.label[lang]}>
            {options}
          </optgroup>
        ) : (
          options
        );
      })}
    </select>
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-muted">
        <T bn={label.bn} en={label.en} />
      </span>
      {select("bn")}
      {select("en")}
    </div>
  );
}

/**
 * On phones, where the columns stand one under another in each row, what tells them apart instead of their names
 * over every verse: the first unmarked, then a line on the left, in the accent, grey, and dashed grey. The menus at the
 * top carry the same marks, as the key.
 */
const MARKERS = [
  "",
  "max-md:border-l-2 max-md:border-accent max-md:pl-3",
  "max-md:border-l-2 max-md:border-stone-400 max-md:pl-3 dark:max-md:border-stone-500",
  "max-md:border-l-2 max-md:border-dashed max-md:border-stone-400 max-md:pl-3 dark:max-md:border-stone-500",
];
const markerOf = (place: number) => MARKERS[Math.min(Math.max(place, 0), MARKERS.length - 1)];

/** Whether a version is the text itself (the original, or another form of it in its language) or a translation. */
type Kind = "original" | "translation";
/** A column of the reader: the version it shows, and which versions its menu offers (one kind, or any). */
interface Column {
  id: string;
  offers: Kind | "any";
}

const KIND_LABELS: Record<Kind, { bn: string; en: string }> = {
  original: { bn: "মূল পাঠ", en: "Original" },
  translation: { bn: "অনুবাদ", en: "Translations" },
};

/**
 * A column's menu of versions. Native menus can't switch language with the site, so there's one for each,
 * and the site's language switch shows one. Versions in other columns are there but can't be chosen.
 */
function VersionMenu({
  column,
  versions,
  kindOf,
  taken,
  onPick,
}: {
  column: Column;
  versions: ShastraVersion[];
  kindOf: (version: ShastraVersion) => Kind;
  taken: Set<string>;
  onPick: (id: string) => void;
}) {
  const offered = versions.filter((version) => column.offers === "any" || kindOf(version) === column.offers);
  const current = versions.find((version) => version.id === column.id)!;
  // A column with no other version to choose: its name in a box the size and line of the menus beside it, without
  // their arrow, so the headers line up.
  if (offered.length < 2) {
    return (
      <span className="flex h-8 min-w-0 flex-1 items-center border border-stone-300 px-2 text-sm text-ink dark:border-stone-700">
        <span className="truncate">
          <T bn={current.label.bn} en={current.label.en} />
        </span>
      </span>
    );
  }
  const options = (lang: "bn" | "en", list: ShastraVersion[]) =>
    list.map((version) => (
      <option key={version.id} value={version.id} disabled={taken.has(version.id) && version.id !== column.id}>
        {version.label[lang]}
      </option>
    ));
  const menu = (lang: "bn" | "en") => (
    <select
      key={lang}
      value={column.id}
      onChange={(event) => onPick(event.target.value)}
      aria-label={lang === "bn" ? "এই কলামের সংস্করণ" : "This column's version"}
      className={`lang-${lang} h-8 min-w-0 flex-1 cursor-pointer border border-stone-300 bg-ground px-2 text-sm text-ink hover:border-accent dark:border-stone-700`}
    >
      {column.offers === "any"
        ? (["original", "translation"] as const).map((kind) => {
            const list = offered.filter((version) => kindOf(version) === kind);
            return list.length ? (
              <optgroup key={kind} label={KIND_LABELS[kind][lang]}>
                {options(lang, list)}
              </optgroup>
            ) : null;
          })
        : options(lang, offered)}
    </select>
  );
  return (
    <>
      {menu("bn")}
      {menu("en")}
    </>
  );
}

/**
 * A chapter's segments in columns side by side, aligned segment by segment: in columns on wider screens, one under
 * another on phones. At first there's a column for each version not set to start hidden; each column has a menu of
 * the versions of its kind (the original text, or translations), and the reader can add columns, whose menus offer
 * every version, and remove them. The columns are remembered per work, and for Sanskrit the script and the way व
 * is written for every work, in this browser. Each segment's number links to it, and copies that link.
 */
export default function ShastraReader({
  workSlug,
  versions: stored,
  segments,
  numbers,
  kinds,
  variants,
  pages,
  titles,
  cite,
  title,
}: {
  /** The work's name, for the reference line of copied text. */
  title: { bn: string; en: string };
  workSlug: string;
  versions: ShastraVersion[];
  segments: ShastraSegment[];
  numbers?: Array<string | null>;
  kinds?: SegmentKind[];
  /**
   * Segments set apart, shown faded with a rule and a label: "bracketed", in the edition's double brackets (a later
   * addition it keeps); "later", left out of it and filled in from the Textus Receptus, which a switch can hide.
   */
  variants?: Array<"bracketed" | "later" | null>;
  /** The reference edition's volume and page where a segment begins a new one (the PTS's D I 1), shown under its number. */
  pages?: Array<string | null>;
  /** A heading row's title in the margin, where a row's number goes (a stanza's: স্তবক ১). */
  titles?: Array<{ bn: string; en: string } | null>;
  /** The chapter's place, put before each segment number, such as "1.1" or "HV 46"; empty for front matter. */
  cite: { bn: string; en: string };
}) {
  const storageKey = `pratnakosha-shastra-${workSlug}-columns`;
  const asideKey = `pratnakosha-shastra-${workSlug}-asides`;
  // The work's versions, then the transliterations generated from them, which start hidden. What comments on the
  // text (an explanation, a commentary, notes) isn't a column: it has menus of its own, and shows in its own rows.
  const versions = useMemo(() => [...stored, ...layersOf(stored)].filter((version) => !version.comments), [stored]);
  const asideGroups = ASIDES.map((group) => ({ ...group, list: stored.filter((version) => version.comments === group.id) })).filter((group) => group.list.length > 0);
  // Each group's choice: a version's id, or "" for none; at first the first that doesn't start hidden.
  const [asideChoice, setAsideChoice] = useState<Partial<Record<Aside, string>>>({});
  const asideOf = (group: (typeof asideGroups)[number]) => {
    const chosen = asideChoice[group.id];
    if (chosen === "" || group.list.some((version) => version.id === chosen)) return chosen!;
    return group.list.find((version) => !version.hidden)?.id ?? "";
  };
  const chosenAsides = asideGroups.flatMap((group) => group.list.filter((version) => version.id === asideOf(group)));
  // The text's own language: versions in it are the text itself (a padapāṭha, another spelling); the rest translate it.
  const originalLang = versions.find((version) => version.original)?.lang;
  // A layer is of its version's kind: the original's transliteration with the originals, a translation's (the
  // Caryāpada's Tibetan in Bengali script) with the translations.
  const kindOf = (version: ShastraVersion): Kind => {
    const base = version.layer ? (stored.find((each) => each.id === version.layer!.of) ?? version) : version;
    return base.original || base.lang === originalLang ? "original" : "translation";
  };
  // A column for each version that doesn't start hidden; where a chapter has none of a kind that way (Bikkurim's
  // fourth chapter is only in the Kaufmann manuscript), the first of that kind it has.
  // A version standing in where another lacks a segment (Caryā 23's lost lines, in the Sanskrit reconstruction)
  // shows there, so it isn't a column of its own unless the reader adds it.
  const defaults = (): Column[] => {
    const kinds = [...new Set(versions.map(kindOf))];
    const standIns = new Set(versions.map((version) => version.standIn?.id));
    return kinds
      .flatMap((kind) => {
        const ofKind = versions.filter((version) => kindOf(version) === kind);
        const open = ofKind.filter((version) => !version.hidden);
        return open.length ? open : ofKind.filter((version) => !standIns.has(version.id)).slice(0, 1);
      })
      // The original first, then the translations, each in the work's order.
      .sort((a, b) => Number(kindOf(a) === "translation") - Number(kindOf(b) === "translation") || versions.indexOf(a) - versions.indexOf(b))
      .map((version) => ({ id: version.id, offers: kindOf(version) }));
  };
  const [columns, setColumns] = useState<Column[]>(defaults);
  const [script, setScript] = useState<SanskritScript>("beng");
  const [va, setVa] = useState<VaMode>("va");
  const [copied, setCopied] = useState<number | null>(null);
  const [copiedText, setCopiedText] = useState<number | null>(null);
  /** The verse being made into a picture: its row, and its number. */
  const [card, setCard] = useState<{ row: HTMLElement; n: string } | null>(null);
  const hasSanskrit = stored.some((version) => version.sanskrit);
  const hasLater = Boolean(variants?.includes("later"));
  const [showLater, setShowLater] = useState(true);
  const [fonts, setFonts] = useState<Record<string, string>>({});
  // On phones the controls are folded behind one button, so the text starts near the top.
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Whether the saved layout has been read, after which a linked verse is scrolled back into place.
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    try {
      if (localStorage.getItem(LATER_KEY) === "hide") setShowLater(false);
    } catch {
      // Storage can be blocked; then they show.
    }
  }, []);
  const chooseLater = (show: boolean) => {
    setShowLater(show);
    try {
      localStorage.setItem(LATER_KEY, show ? "show" : "hide");
    } catch {
      // As above.
    }
  };

  // Before the browser paints, so a saved layout shows at once rather than the default first.
  useLayoutEffect(() => {
    try {
      // The columns as last arranged, less any version this chapter doesn't have.
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
      if (Array.isArray(saved)) {
        const valid = saved.filter(
          (column: Column, index: number) =>
            column &&
            versions.some((version) => version.id === column.id) &&
            ["original", "translation", "any"].includes(column.offers) &&
            saved.findIndex((other: Column) => other?.id === column.id) === index
        );
        if (valid.length) setColumns(valid);
      }
      const sanskrit = JSON.parse(localStorage.getItem(SANSKRIT_KEY) ?? "null");
      if (sanskrit && SCRIPTS.some((option) => option.id === sanskrit.script)) setScript(sanskrit.script);
      if (sanskrit && VA_MODES.some((option) => option.id === sanskrit.va)) setVa(sanskrit.va);
      const asides = JSON.parse(localStorage.getItem(asideKey) ?? "null");
      if (asides && typeof asides === "object" && !Array.isArray(asides)) setAsideChoice(asides);
      const picked = JSON.parse(localStorage.getItem(FONTS_KEY) ?? "null");
      if (picked && typeof picked === "object" && !Array.isArray(picked)) setFonts(picked);
    } catch {
      // Storage can be blocked; then the defaults show.
    }
    // A link from a search result names the version the words were found in (?v=en-jennings): it shows, in place of
    // the column of its kind (or in a column of its own), or chosen in its commentary's menu. For this visit only:
    // the saved layout stays as it was.
    const wanted = new URLSearchParams(location.search).get("v");
    const found = wanted ? versions.find((version) => version.id === wanted) : undefined;
    const aside = wanted ? stored.find((version) => version.id === wanted && version.comments === "commentary") : undefined;
    if (found)
      setColumns((current) => {
        if (current.some((column) => column.id === found.id)) return current;
        const kind = kindOf(found);
        const at = current.findIndex((column) => {
          const shown = versions.find((version) => version.id === column.id);
          return shown && kindOf(shown) === kind;
        });
        return at >= 0 ? current.map((column, index) => (index === at ? { ...column, id: found.id } : column)) : [...current, { id: found.id, offers: kind }];
      });
    else if (aside) setAsideChoice((current) => ({ ...current, [aside.comments!]: aside.id }));
    setRestored(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- kindOf and stored follow versions.
  }, [storageKey, asideKey, versions]);
  // The saved layout can move the rows: a page opened at a verse (#p5), or at a row without a number (#s5, which the
  // search links to), goes back to it once the layout is in place.
  useEffect(() => {
    if (!restored || !/^#[ps]/.test(location.hash)) return;
    document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  }, [restored]);

  const remember = (key: string, value: unknown) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // As above.
    }
  };
  const arrange = (next: Column[]) => {
    setColumns(next);
    remember(storageKey, next);
  };
  const pick = (index: number, id: string) => arrange(columns.map((column, at) => (at === index ? { ...column, id } : column)));
  const remove = (index: number) => columns.length > 1 && arrange(columns.filter((_, at) => at !== index));
  const unused = versions.filter((version) => !columns.some((column) => column.id === version.id));
  const add = () => unused.length > 0 && arrange([...columns, { id: unused[0].id, offers: "any" }]);
  const taken = new Set(columns.map((column) => column.id));
  const chooseScript = (next: SanskritScript) => {
    setScript(next);
    remember(SANSKRIT_KEY, { script: next, va });
  };
  const chooseVa = (next: VaMode) => {
    setVa(next);
    remember(SANSKRIT_KEY, { script, va: next });
  };
  const chooseFont = (menu: string, id: string) => {
    const next = { ...fonts, [menu]: id };
    if (!id) delete next[menu];
    setFonts(next);
    remember(FONTS_KEY, next);
  };
  const chooseAside = (group: Aside, id: string) => {
    const next = { ...asideChoice, [group]: id };
    setAsideChoice(next);
    remember(asideKey, next);
  };

  const visible = columns.map((column) => versions.find((version) => version.id === column.id)).filter((version): version is ShastraVersion => Boolean(version));
  // Notes, with the texts whose marks they explain, when one of those is shown (a column, or the commentary chosen)
  // and has marks on this page; where the page has none of those texts (a lost song's note), always.
  const onPage = new Set([...visible.map((version) => version.layer?.of ?? version.id), ...chosenAsides.map((version) => version.id)]);
  const marked = (id: string) => onPage.has(id) && segments.some((segment) => segment[id]?.includes("<sup>"));
  const notes = stored.filter(
    (version) =>
      version.comments === "notes" &&
      (!version.annotates?.length || version.annotates.some(marked) || !version.annotates.some((id) => stored.some((each) => each.id === id)))
  );
  const asideVersions = [...chosenAsides, ...notes];
  const sanskritScript = SCRIPTS.find((option) => option.id === script)!;
  // A Sanskrit or Pali text's transliteration, a column of its own, is in IAST; the script switch has Bengali script and
  // Devanagari only, so IAST isn't offered twice.
  const otherScript: SanskritScript = "iast";
  // The texts of the versions shown: the Sanskrit in the chosen script, and the layers transliterated, worked out
  // once per choice rather than on every render.
  const texts = useMemo(
    () =>
      segments.map((segment) =>
        Object.fromEntries(
          [...visible, ...asideVersions].map((version) => {
            const text = segment[version.layer?.of ?? version.id];
            if (!text) return [version.id, text];
            if (version.layer && !version.sanskrit) return [version.id, transliterate(version.script, text, version.layer.to === "beng" || version.layer.to === "hebr" ? version.layer.to : "latn")];
            if (!version.sanskrit) return [version.id, text];
            // Pali is stored romanised, to keep it small, and goes through Devanagari like the Sanskrit.
            return [version.id, showSanskrit(version.romanized ? romanToDeva(text) : text, version.layer ? otherScript : script, va, version.padapatha)];
          })
        )
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `visible` is new each render; its ids say what changed.
    [segments, [...visible, ...asideVersions].map((version) => version.id).join(" "), script, va]
  );
  /** The script a version is shown in, for its font, and its language tag. */
  const shownIn = (version: ShastraVersion): { code: ISO15924ScriptCode; lang: string } => {
    const to = version.layer?.to === "other" ? "latn" : version.layer?.to;
    if (to === "hebr") return { code: "Hebr", lang: `${version.lang}-Hebr` };
    if (to) return to === "beng" ? { code: "Beng", lang: `${version.lang}-Beng` } : { code: "Latn", lang: `${version.lang}-Latn` };
    // The script menu's language tags are Sanskrit's (sa-Beng); Pali takes its own language with the same script.
    if (version.sanskrit) return { code: sanskritScript.code, lang: sanskritScript.lang.replace(/^sa/, version.lang) };
    return { code: version.script as ISO15924ScriptCode, lang: version.lang };
  };
  // The font menus the page's texts need, one for each script (Roman in two: the originals and transliterations, and
  // the translations), and the font picked for each text's.
  const menuOf = (version: ShastraVersion) => menuKey(shownIn(version).code, kindOf(version));
  const fontMenus = [...new Set([...visible, ...asideVersions].map(menuOf))].filter((menu) => FONT_MENUS[menu]);
  const fontOf = (version: ShastraVersion) => fontChoice(menuOf(version), fonts[menuOf(version)]);

  const numberOf = (index: number) => (numbers ? numbers[index] : String(index + 1));
  // A cite ending in a colon or a space takes the number straight after it (2:255, b. Berakhot 2a:5); any other,
  // after a dot (1.1.1).
  const joined = (prefix: string, n: string) => (!prefix ? n : /[: ]$/.test(prefix) ? `${prefix}${n}` : `${prefix}.${n}`);
  const labelOf = (n: string) => ({ en: joined(cite.en, n), bn: joined(cite.bn, toBnDigits(n)) });
  // The margin as wide as the chapter's longest reference needs (আদিপুস্তক ১:১ on one line, not two), about 0.45rem a
  // letter at its small size, between the narrow margin numbers alone need and a seventh of the page; at least one
  // column, for a page that's only commentary (a lost song's notes).
  const longest = segments.reduce((most, _, index) => {
    const n = numberOf(index);
    if (n === null) return most;
    const label = labelOf(n);
    return Math.max(most, [...label.bn].length, [...label.en].length);
  }, 0);
  const margin = Math.min(Math.max(2.75, longest * 0.45 + 0.4), 7.5);
  const grid = { "--cols": `${margin}rem repeat(${Math.max(visible.length, 1)}, minmax(0, 1fr))` } as CSSProperties;
  /**
   * The segment's text in every version shown, in the script and व chosen, then a line saying where it's from,
   * in the reader's language: "— মহাভারতম্ ৬.২৩.১".
   */
  const copyText = (index: number, label: { bn: string; en: string }) => {
    const lang = document.documentElement.dataset.lang === "en" ? "en" : "bn";
    const parts = visible.map((version) => texts[index][version.id]).filter((text): text is string => Boolean(text)).map(plainText);
    // With the reference edition's page it falls on, the last one given at or before it.
    const page = pages?.slice(0, index + 1).findLast(Boolean);
    const reference = `— ${title[lang]} ${label[lang]}${page ? ` (PTS ${page})` : ""}`;
    navigator.clipboard?.writeText(`${parts.join("\n\n")}\n${reference}`).then(
      () => {
        setCopiedText(index);
        setTimeout(() => setCopiedText((current) => (current === index ? null : current)), 1500);
      },
      () => undefined
    );
  };
  const copyLink = (n: string, index: number) => {
    const url = `${location.origin}${location.pathname}#p${n}`;
    navigator.clipboard?.writeText(url).then(
      () => {
        setCopied(index);
        setTimeout(() => setCopied((current) => (current === index ? null : current)), 1500);
      },
      () => undefined
    );
  };

  return (
    <div>
      {/* Phones: one button for the controls, and the columns' names with their marks, as the key to the rows. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm md:hidden">
        <button
          type="button"
          onClick={() => setSettingsOpen((open) => !open)}
          aria-expanded={settingsOpen}
          className={`inline-flex h-8 items-center border px-2.5 transition-colors ${settingsOpen ? "border-accent bg-accent text-ground" : "border-stone-300 text-stone-600 hover:border-accent hover:text-accent dark:border-stone-700 dark:text-stone-400"}`}
        >
          <T bn="পড়ার সেটিংস" en="Reading settings" />
        </button>
        {!settingsOpen && visible.length > 1 && (
          <ul className="flex w-full flex-col gap-1 text-xs text-muted">
            {visible.map((version, place) => (
              <li key={version.id} className={place ? markerOf(place) : "pl-[calc(0.75rem+2px)]"}>
                <T bn={version.label.bn} en={version.label.en} />
              </li>
            ))}
          </ul>
        )}
      </div>
      {/* The controls: on wide screens one toolbar line, wrapping as it needs to; on phones, in the panel, one under another. */}
      <div className={`flex flex-col gap-2 text-sm md:flex-row md:flex-wrap md:items-center md:gap-x-6 md:gap-y-3 ${settingsOpen ? "max-md:mt-3" : "max-md:hidden"}`}>
        {versions.length > 1 && unused.length > 0 && (
          <div>
            <button
              type="button"
              onClick={add}
              className="inline-flex h-8 items-center gap-1.5 border border-stone-300 px-2.5 text-stone-600 transition-colors hover:border-accent hover:text-accent dark:border-stone-700 dark:text-stone-400"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <T bn="কলাম যোগ করুন" en="Add a column" />
            </button>
          </div>
        )}
        {hasSanskrit && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Segmented label={{ bn: "লিপি", en: "Script" }} options={SCRIPTS} isOn={(id) => id === script} onPick={chooseScript} />
            {script === "beng" && <Segmented label={{ bn: "व", en: "व as" }} options={VA_MODES} isOn={(id) => id === va} onPick={chooseVa} />}
          </div>
        )}
        {asideGroups.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {asideGroups.map((group) => (
              <AsideMenu key={group.id} label={{ bn: group.bn, en: group.en }} list={group.list} value={asideOf(group)} onPick={(id) => chooseAside(group.id, id)} />
            ))}
          </div>
        )}
        {fontMenus.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {fontMenus.map((menu) => (
              <FontMenu key={menu} menu={menu} value={fontChoice(menu, fonts[menu])?.id ?? ""} onPick={(id) => chooseFont(menu, id)} />
            ))}
          </div>
        )}
        {hasLater && (
          <Segmented
            label={{ bn: "গৃহীত পাঠের পদ", en: "Textus Receptus verses" }}
            options={[
              { id: "show", bn: "দেখান", en: "Show", title: "Show the verses this edition leaves out, from the Textus Receptus" },
              { id: "hide", bn: "লুকান", en: "Hide", title: "Show this edition's text alone" },
            ]}
            isOn={(id) => (id === "show") === showLater}
            onPick={(id) => chooseLater(id === "show")}
          />
        )}
        {hasSanskrit && script === "beng" && va === "altba" && (
          <p role="note" className="max-w-prose border-l-2 border-accent pl-3 md:basis-full text-xs leading-relaxed text-stone-600 dark:text-stone-400">
            <T
              bn="এই রীতিতে ব মানে অন্তঃস্থ ব (व), আর বর্গীয় ব (ब) লেখা হয় নিজস্ব অক্ষরে, যা দেখতে ৰ-এর মতো। অক্ষরটি ইউনিকোড ১৮.০-তে (২০২৬) যোগ হয়েছে, তাই বেশির ভাগ ফন্ট আর ডিভাইসে এখনো নেই: এর জায়গায় খালি বাক্স দেখা যেতে পারে, আর এর যুক্তাক্ষর ভেঙে হসন্তসহ দেখা যেতে পারে। লেখাটি কপি করলে অক্ষরটি ঠিকই থাকে।"
              en="In this convention ব is va (व), and ba (ब) has a letter of its own, drawn like ৰ. It was added in Unicode 18.0 (2026), so most fonts and devices don't have it yet: it may show as an empty box, and its conjuncts may fall apart with a visible hasanta. Copied text keeps the letter all the same."
            />
          </p>
        )}
      </div>

      {/* The columns' menus: on wide screens kept in view under the site's bar (h-11) as the page scrolls, so a long
          chapter's columns stay named; on phones, in the panel. */}
      {versions.length > 1 && (
        <div
          className={`mt-5 flex flex-col gap-2 border-b border-stone-200 pb-2 dark:border-stone-800 md:sticky md:top-11 md:z-20 md:grid md:gap-x-5 md:bg-ground md:pt-2 md:[grid-template-columns:var(--cols)] ${settingsOpen ? "" : "max-md:hidden"}`}
          style={grid}
        >
          <span className="hidden md:block" />
          {columns.map((column, index) => (
            <div key={index} className={`flex min-w-0 items-center gap-1 ${markerOf(visible.findIndex((version) => version.id === column.id))}`}>
              <VersionMenu column={column} versions={versions} kindOf={kindOf} taken={taken} onPick={(id) => pick(index, id)} />
              {columns.length > 1 && (
                <button
                  type="button"
                  onClick={() => remove(index)}
                  aria-label="Remove this column"
                  title="Remove this column"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-stone-300 text-muted transition-colors hover:border-accent hover:text-accent dark:border-stone-700"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* The rows' styling is set once here rather than on each row, since a chapter can run to hundreds. */}
      <ol
        className="mt-1 [&>li]:scroll-mt-20 md:[&>li]:scroll-mt-32 [&>li]:border-b [&>li]:border-stone-200 [&>li]:py-3 dark:[&>li]:border-stone-800 md:[&>li]:grid md:[&>li]:gap-x-5 md:[&>li]:[grid-template-columns:var(--cols)] [&>li.sp]:border-0 [&>li.sp]:pb-0 [&>li.sp]:pt-4 [&_.n>a]:block [&_.n>a]:pt-1 [&_.n>a]:font-mono [&_.n>a]:text-[11px] [&_.n>a]:text-muted [&_.n>a:hover]:text-accent [&>li>div+div]:mt-2 md:[&>li>div+div]:mt-0"
        style={grid}
      >
        {segments.map((_, index) => {
          const n = numberOf(index);
          const kind = kinds?.[index] ?? "paragraph";
          if (kind === "speaker") {
            return (
              <li key={index} id={`s${index}`} className="sp">
                <span />
                {visible.map((version) => (
                  <SegmentText key={version.id} version={version} text={texts[index][version.id]} shown={shownIn(version)} font={fontOf(version)} className="text-sm text-muted" />
                ))}
              </li>
            );
          }
          // A closing title (Mettasuttaṃ, … niṭṭhitā): set apart, centred under the text, without a number.
          if (kind === "closing") {
            return (
              <li key={index} id={`s${index}`} className="closing shastra-seg">
                {titles?.[index] ? (
                  <span className="pt-0.5 text-[11px] text-muted">
                    <T bn={titles[index]!.bn} en={titles[index]!.en} />
                  </span>
                ) : (
                  <span />
                )}
                {/* A version without the title (the cuneiform beside a heading of the composite) leaves its place empty. */}
                {visible.map((version) =>
                  texts[index][version.id] ? (
                    <SegmentText key={version.id} version={version} text={texts[index][version.id]} shown={shownIn(version)} font={fontOf(version)} className="text-center text-sm text-muted" />
                  ) : (
                    <span key={version.id} />
                  )
                )}
              </li>
            );
          }
          // What comments on the text (an explanation, a commentary, notes), as its menus choose: set apart in one box
          // across the columns, each part under its name, smaller, so it doesn't read as the text's next line.
          if (kind === "commentary") {
            const shown = [...visible, ...asideVersions].filter((version) => texts[index][version.id]);
            if (!shown.length) return null;
            return (
              // Its place in the chapter as its anchor (#s5), which the search links to, as it has no number.
              <li key={index} id={`s${index}`} className="commentary shastra-seg">
                <span />
                <div className="space-y-3 border-l-2 border-stone-300 bg-stone-100 px-3 py-2 dark:border-stone-700 dark:bg-stone-900 md:[grid-column:2/-1]">
                  {shown.map((version) => (
                    <div key={version.id}>
                      <p className="mb-0.5 text-[11px] text-muted">
                        <T bn={version.label.bn} en={version.label.en} />
                      </p>
                      <SegmentText version={version} text={texts[index][version.id]} shown={shownIn(version)} font={fontOf(version)} className="text-sm leading-relaxed" />
                    </div>
                  ))}
                </div>
              </li>
            );
          }
          const label = n === null ? null : labelOf(n);
          const variant = variants?.[index];
          if (variant === "later" && !showLater) return null;
          return (
            <li
              key={index}
              id={n === null ? `s${index}` : `p${n}`}
              className={`shastra-seg group ${variant ? `-ml-2.5 border-l-2 border-l-stone-300 pl-2 dark:border-l-stone-700 ${variant === "later" ? "opacity-75" : "opacity-80"}` : ""}`}
            >
              {label ? (
                <div className="n flex items-center gap-2 md:flex-col md:items-start md:gap-1">
                  <a
                    href={`#p${n}`}
                    onClick={() => copyLink(n!, index)}
                  >
                    {copied === index ? <T bn="কপি হয়েছে" en="Copied" /> : <T bn={label.bn} en={label.en} />}
                  </a>
                  {/* Shown on hover, or always where there's no hover, as on phones. */}
                  <button
                    type="button"
                    onClick={() => copyText(index, label)}
                    aria-label={copiedText === index ? "Copied" : "Copy the text"}
                    title="Copy the text, as shown, with its reference"
                    className="text-muted opacity-0 transition-opacity hover:text-accent focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                  >
                    {copiedText === index ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                  </button>
                  <button
                    type="button"
                    onClick={(event) => setCard({ row: event.currentTarget.closest("li")!, n: n! })}
                    aria-label="Share as an image"
                    title="Share as an image, with its reference"
                    className="text-muted opacity-0 transition-opacity hover:text-accent focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  {pages?.[index] && (
                    // Where a page of the Pali Text Society's edition begins: the reference scholars cite (D I 1).
                    <span className="font-mono text-[10px] leading-tight text-muted" title="Pali Text Society edition: volume and page">
                      {pages[index]}
                    </span>
                  )}
                  {variant && (
                    <span
                      className="text-[10px] leading-tight text-muted"
                      title={
                        variant === "later"
                          ? "Not in this edition: from the Textus Receptus (Scrivener 1894)"
                          : "In double brackets in this edition: judged a later addition, kept for its age and importance"
                      }
                    >
                      {variant === "later" ? <T bn="গৃহীত পাঠ" en="Textus Receptus" /> : <T bn="পরবর্তী সংযোজন" en="Later addition" />}
                    </span>
                  )}
                </div>
              ) : (
                <span />
              )}
              {visible.map((version, place) => {
                // Where this version lacks the segment, the version that stands in for it, unless that one is shown.
                const own = texts[index][version.id];
                const standIn =
                  !own && version.standIn && segments[index][version.standIn.id] && !visible.some((each) => each.id === version.standIn!.id)
                    ? stored.find((each) => each.id === version.standIn!.id)
                    : undefined;
                return (
                  <div key={version.id} className={markerOf(place)}>
                    <SegmentText
                      version={standIn ?? version}
                      text={standIn ? segments[index][standIn.id] : own}
                      shown={shownIn(standIn ?? version)}
                      font={fontOf(standIn ?? version)}
                      className={kind === "verse" ? "text-lg" : "text-[1.05rem]"}
                    />
                    {standIn && version.standIn && (
                      <p className="mt-0.5 text-[11px] text-muted">
                        <T bn={version.standIn.note.bn} en={version.standIn.note.en} />
                      </p>
                    )}
                  </div>
                );
              })}
            </li>
          );
        })}
      </ol>
      {card && (
        <VerseCardDialog
          row={card.row}
          versions={visible}
          title={title}
          label={labelOf(card.n)}
          fileName={`${workSlug}-${labelOf(card.n).en}.png`.replace(/[^\p{L}\p{M}\p{N}.]+/gu, "-")}
          onClose={() => setCard(null)}
        />
      )}
    </div>
  );
}

/** One version's text of a segment, in its script's font and direction, or a dash where the version lacks it. */
function SegmentText({
  version,
  text,
  shown,
  font,
  className,
}: {
  version: ShastraVersion;
  text: string | undefined;
  shown: { code: ISO15924ScriptCode; lang: string };
  /** A font the reader picked for this script, put before the site's own. */
  font?: FontChoice;
  className: string;
}) {
  if (!text) {
    return (
      <p className="text-muted" aria-label="Not in this version">
        —
      </p>
    );
  }
  const profile = getScriptProfile(shown.code);
  // The script's class carries its font, line height and font features, so nothing is repeated inline, but for
  // scripts whose fonts are too large to bundle, such as Chinese: they load theirs when a page first shows them.
  const onDemand = ON_DEMAND_FONTS[profile.code];
  // A version's own hand, such as a riwāya's font for the Qurʾān, goes before the script's font where that's bundled.
  const hand = !onDemand && version.font ? HANDS[version.font] : undefined;
  const own = onDemand ? onDemandFontStack(onDemand, version.font) : `${hand ? `var(${hand.variable}), ` : ""}${profile.fontFamily}, var(--font-fallbacks)`;
  const style: CSSProperties = {
    ...((onDemand || font || hand) && { fontFamily: font ? `${font.family}, ${own}` : own }),
    ...(onDemand && { lineHeight: 1.9, ...(profile.code === "Xsux" || profile.code === "Avst" ? { fontSize: "1.3em" } : {}) }),
    // The King Fahd Complex's riwāya fonts draw small beside Amiri.
    ...(hand && !font && { fontSize: "1.4em" }),
    // A picked font drops the tightening set for Newsreader (.script-latn): browsers turn a font's contextual
    // alternates off where letters are spaced, and Fast's bold word-starts are made of them.
    ...(font && { letterSpacing: "normal" }),
  };
  return (
    // The script classes make right-to-left scripts inline-block, to sit inside Bengali in entries; here a paragraph
    // spans its column, so it starts from the right.
    <p lang={shown.lang} dir={version.direction === "rtl" ? "rtl" : undefined} className={`${profile.cssClass} !block ${className}`} style={style}>
      {onDemand && <link rel="stylesheet" href={onDemandStylesheetUrl(onDemand.family)} precedence="default" />}
      {font?.stylesheet && <link rel="stylesheet" href={font.stylesheet} precedence="default" />}
      <MarkupText markup={text} />
    </p>
  );
}
