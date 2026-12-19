"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import AncientGlyph from "@/components/brand/AncientGlyph";
import Logotype from "@/components/brand/Logotype";
import FaceLogotype from "@/components/brand/FaceLogotype";
import PillarLogotype from "@/components/brand/PillarLogotype";
import { useLang, type Lang } from "@/components/i18n/LanguageProvider";
import T from "@/components/i18n/T";
import FormText from "@/components/entry/FormText";
import { toBnDigits } from "@/lib/format";
import {
  CONCEPTS,
  GENDERS,
  SOUNDS,
  filterRows,
  type LabeledOption,
  type SearchRow,
} from "@/lib/search";
import { useSlashFocus } from "./useSlashFocus";
import { useFitPlaceholder } from "./useFitPlaceholder";
import FilterSelect from "./FilterSelect";
import SeeAll from "./SeeAll";
import ShastraHomeSearch from "@/components/shastra/ShastraHomeSearch";
import { KOSHA_LIST_MEANINGS, PILLARS, SHASTRA_LISTED, type Face, type Pillar } from "@/lib/site";
import AllSearch from "./AllSearch";
import LipiSearch from "./LipiSearch";
import KramaTab from "./KramaTab";
import { announceFace } from "@/components/layout/usePageFace";
import TransitionLink from "@/components/layout/TransitionLink";
import { navigateWithTransition } from "@/lib/faceTransition";

interface State {
  q: string;
  concept: string;
  sound: string;
  gender: string;
  browse: boolean;
}

const EMPTY_STATE: State = { q: "", concept: "", sound: "", gender: "", browse: false };

function readState(params: { get(name: string): string | null }): State {
  return {
    q: params.get("q") ?? "",
    concept: params.get("concept") ?? "",
    sound: params.get("sound") ?? "",
    gender: params.get("gender") ?? "",
    browse: params.get("browse") === "1",
  };
}

function urlOf(state: State) {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  if (state.concept) params.set("concept", state.concept);
  if (state.sound) params.set("sound", state.sound);
  if (state.gender) params.set("gender", state.gender);
  if (state.browse) params.set("browse", "1");
  const query = params.toString();
  return query ? `/kosha?${query}` : "/kosha";
}

/** Set when a search elsewhere sends its first keystroke to /kosha, so the box there takes the focus. */
const FOCUS_KEY = "pratnakosha-search-focus";

function writeUrl(state: State) {
  window.history.replaceState(null, "", urlOf(state));
}

const PLACEHOLDER: Record<Lang, string> = {
  bn: "নাম বা ধাতু খুঁজুন (যেমন: সারা, হিয়া, *śarrat-)...",
  en: "Search a name or root (e.g. Sara, Hiya, *śarrat-)...",
};


/** The homepage's tab: a pillar, or none chosen, when its bar searches them all. */
type Tab = Pillar | "all";
const TABS = Object.keys(PILLARS) as Pillar[];

const tabIn = (params: { get(name: string): string | null }): Tab => {
  const face = params.get("face");
  return TABS.includes(face as Pillar) && (face !== "shastra" || SHASTRA_LISTED) ? (face as Pillar) : "all";
};

/**
 * The four pillars as four tabs sharing the search bar's width, under the centred name: plain words, the one chosen
 * filled and joined to the bar, and the bar and the filters under it are that pillar's. On the homepage, choosing the chosen one again
 * unchooses it, and the bar searches all of them.
 */
function PillarTabs({ tab, onPick }: { tab: Tab; onPick: (pillar: Pillar) => void }) {
  return (
    <div role="tablist" aria-label="প্রত্নশাস্ত্র / প্রত্নকোষ / প্রত্নক্রম / প্রত্নলিপি" className="mt-7 flex w-full max-w-xl">
      {TABS.filter((id) => id !== "shastra" || SHASTRA_LISTED).map((id) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={tab === id}
          onClick={() => onPick(id)}
          className={`-ml-px inline-flex h-8 flex-1 items-center justify-center border border-b-0 font-bengali text-sm transition-colors first:ml-0 ${
            tab === id
              ? "relative border-accent bg-accent text-ground"
              : "border-transparent text-stone-500 hover:text-accent dark:text-stone-400"
          }`}
        >
          <T bn={PILLARS[id].short.bn} en={PILLARS[id].short.en} />
        </button>
      ))}
    </div>
  );
}

function SourceTag({ row, className }: { row: SearchRow; className: string }) {
  if (row.origin.length === 0) return null;
  return (
    <span className={`inline-flex min-w-0 flex-wrap items-baseline gap-x-1 truncate text-xs text-muted ${className}`}>
      <T bn={row.sourceLang.bn} en={row.sourceLang.en} /> &lt;{" "}
      <span dir="ltr" className="inline-flex flex-wrap items-baseline gap-x-1">
        {row.origin.map((part, index) => (
          <Fragment key={index}>
            {index > 0 && <span aria-hidden="true">+</span>}
            {part.lang_iso || part.script_iso ? <FormText node={{ ...part, lang_iso: part.lang_iso ?? "", script_iso: part.script_iso ?? "" }} size="sm" /> : part.form}
          </Fragment>
        ))}
      </span>
    </span>
  );
}

function ResultRow({ row }: { row: SearchRow }) {
  return (
    <li>
      <Link href={`/entry/${row.slug}`} className="group block py-3 focus-visible:-outline-offset-2">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="shrink-0 font-bengali text-2xl font-normal leading-snug text-accent group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">
            {row.bn}
          </span>
          <span className="shrink-0 italic text-stone-600 dark:text-stone-400">{row.latin}</span>
          <span className="min-w-0 truncate text-xs text-muted">
            <span className="font-ipa">{row.ipa}</span>
            {row.skeleton && (
              <span className="hidden sm:inline">
                {" · "}
                <span className="font-mono">{row.skeleton}</span>
              </span>
            )}
          </span>
          <SourceTag row={row} className="ml-auto hidden max-w-[40%] shrink-0 pl-3 sm:inline" />
        </div>
        {/* The short meaning, unless KOSHA_LIST_MEANINGS is off; the source still shows on phones. */}
        <div className="mt-0.5 flex min-w-0 items-baseline gap-2">
          {KOSHA_LIST_MEANINGS && (
            <p className="min-w-0 flex-1 truncate text-sm text-stone-700 dark:text-stone-300">
              <span lang="bn" className="lang-bn font-bengali">
                {row.glossBn}
              </span>
              <span className="lang-en">{row.glossEn}</span>
            </p>
          )}
          <SourceTag row={row} className="max-w-[45%] shrink-0 sm:hidden" />
        </div>
      </Link>
    </li>
  );
}

function ResultSummary({ count, onClear }: { count: number; onClear: () => void }) {
  const summary: ReactNode =
    count === 0 ? (
      <T bn="কোনো ভুক্তি মেলেনি" en="No entries found" />
    ) : (
      <T bn={`${toBnDigits(count)}টি ভুক্তি`} en={`${count} ${count === 1 ? "entry" : "entries"}`} />
    );

  return (
    <div className="mt-6 flex w-full max-w-xl items-center justify-between text-xs text-muted">
      <span role="status">{summary}</span>
      <button
        type="button"
        onClick={onClear}
        className="inline-flex h-7 items-center px-1 hover:text-accent"
      >
        <T bn="সব মুছুন" en="Clear all" />
      </button>
    </div>
  );
}

/**
 * The name, the pillars' tabs, and the chosen pillar's search bar and filters, in three places:
 * - on the homepage, under প্রত্ন (`logo`, which grows the chosen pillar's ending), where the tabs switch in place,
 *   the bar with none chosen searches them all (AllSearch), and a search in প্রত্নকোষ's bar goes on at /kosha;
 * - `listing`, on /kosha, প্রত্নকোষ's own page: its results under it, or with nothing searched, `children` (the
 *   index), and the address carries the search (/kosha?q=...);
 * - `docked` at the top of a pillar's own page, without results: প্রত্নশাস্ত্র's library, প্রত্নক্রম's and
 *   প্রত্নলিপি's, which name their pillar with its logotype.
 * Away from the homepage the tabs go to the other face's page, with a view transition, as searching does.
 */
export default function NameSearch({
  rows,
  docked,
  listing,
  logo,
  children,
}: {
  rows: SearchRow[];
  docked?: Pillar;
  listing?: boolean;
  logo?: ReactNode;
  children?: ReactNode;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const { lang } = useLang();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [state, setState] = useState<State>(() => readState(params));
  const [tab, setTab] = useState<Tab>(() => docked ?? (listing ? "kosha" : tabIn(params)));
  // The face of /kosha and the library, whose name is প্রত্নকোষ's or প্রত্নশাস্ত্র's.
  const face: Face = tab === "shastra" ? "shastra" : "kosha";
  const [focused, setFocused] = useState(false);

  useSlashFocus(inputRef);
  const placeholder = useFitPlaceholder(PLACEHOLDER[lang]);

  // The faces' pages, loaded ahead so moving between them (the tabs, the logo) doesn't wait on the network.
  useEffect(() => {
    const idle = (callback: () => void) => (typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(callback) : setTimeout(callback, 200));
    idle(() => ["/", ...TABS.map((id) => PILLARS[id].home)].forEach((page) => router.prefetch(page)));
  }, [router]);

  // Follow navigation from outside this component (the Index link, the wordmark).
  // Skipped while typing, so a late URL update can't overwrite newer keystrokes.
  useEffect(() => {
    if (docked || listing) return;
    setTab(tabIn(params));
    announceFace();
  }, [params, docked, listing]);

  // Arriving from a search elsewhere, the box takes the focus, so typing carries on.
  useEffect(() => {
    try {
      if (listing && sessionStorage.getItem(FOCUS_KEY)) {
        sessionStorage.removeItem(FOCUS_KEY);
        const input = inputRef.current;
        input?.focus();
        input?.setSelectionRange(input.value.length, input.value.length);
      }
    } catch {
      // Storage can be blocked; then the box simply isn't focused.
    }
  }, [listing]);

  useEffect(() => {
    if (document.activeElement === inputRef.current) return;
    setState(readState(params));
  }, [params]);

  const update = (patch: Partial<State>) => {
    const next = { ...state, ...patch };
    setState(next);
    if (listing) {
      writeUrl(next);
      return;
    }
    // Elsewhere, the search happens on /kosha.
    try {
      if (patch.q !== undefined) sessionStorage.setItem(FOCUS_KEY, "1");
    } catch {
      // As above.
    }
    navigateWithTransition(() => router.push(urlOf(next)));
  };

  const results = useMemo(() => filterRows(rows, state), [rows, state]);
  const isActive = Boolean(listing) && Boolean(state.q || state.concept || state.sound || state.gender || state.browse);
  const hasQuery = state.q.trim().length > 0;

  const syllableOptions: LabeledOption[] = useMemo(
    () =>
      Array.from(new Set(rows.map((row) => row.syllables)))
        .sort((a, b) => a - b)
        .map((count) => ({
          value: String(count),
          bn: `${toBnDigits(count)} দল`,
          en: `${count} syl.`,
        })),
    [rows]
  );

  // On the homepage each tab keeps its own address, such as /?face=shastra; with none chosen it's /. Elsewhere a
  // tab goes to its pillar's page: with the view transition to the other face's, plainly to the two still built.
  const pickTab = (next: Pillar) => {
    if (docked || listing) {
      if (next === tab) return;
      const home = PILLARS[next].home;
      if (next === "kosha" || next === "shastra") navigateWithTransition(() => router.push(home), () => router.prefetch(home));
      else router.push(home);
      return;
    }
    const chosen: Tab = next === tab ? "all" : next;
    setTab(chosen);
    window.history.replaceState(null, "", chosen === "all" ? "/" : `/?face=${chosen}`);
    announceFace();
  };

  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      update({ q: "" });
    } else if (event.key === "ArrowDown") {
      const firstRow = listRef.current?.querySelector("a");
      if (firstRow) {
        event.preventDefault();
        firstRow.focus();
      }
    }
  };

  // Arrow keys walk the result links; Up from the first row, or Esc, returns to the input.
  const onListKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const links = Array.from(event.currentTarget.querySelectorAll("a"));
    const index = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (event.key === "ArrowDown" && links[index + 1]) {
      event.preventDefault();
      links[index + 1].focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (index > 0) links[index - 1].focus();
      else inputRef.current?.focus();
    } else if (event.key === "Escape") {
      inputRef.current?.focus();
    }
  };

  // On /kosha the results, or the index, follow as the page's main part. On the homepage this fills the first
  // screen but for a strip, so the day's row under it shows its top.
  const home = !docked && !listing;
  return (
    <>
    <div className={`flex flex-col items-center px-4 ${home ? "min-h-[calc(100svh-2.75rem-4.5rem)] pb-12 pt-[max(2.5rem,calc(36svh-9rem))]" : "pb-2 pt-10"}`}>
      {/* Above the panel after it (each is a layer of its own, by its view-transition name), so the search's menu
          of works opens over the library, not under it; below the site's bar (z-30). */}
      <div className="relative z-20 flex w-full flex-col items-center [view-transition-name:face-hero]">
      <h1 className="text-accent">
        {home && logo ? (
          // Back to প্রত্ন alone, with no tab chosen.
          <TransitionLink href="/" className="home-logo block" data-tab={tab}>
            {logo}
          </TransitionLink>
        ) : (
          <TransitionLink href={docked === "krama" || docked === "lipi" ? `/?face=${docked}` : face === "shastra" && SHASTRA_LISTED ? "/?face=shastra" : "/"} className="block">
            {docked === "krama" || docked === "lipi" ? (
              <PillarLogotype mark={docked} overhang className="h-20 w-auto md:h-24" />
            ) : SHASTRA_LISTED ? (
              <FaceLogotype face={face} className="h-20 w-auto md:h-24" />
            ) : (
              <Logotype className="h-20 w-auto md:h-24" />
            )}
          </TransitionLink>
        )}
      </h1>

      <PillarTabs tab={tab} onPick={pickTab} />

      {tab === "all" ? (
        <AllSearch rows={rows} />
      ) : tab === "krama" ? (
        // On /krama itself, the page under the tabs says what the bar would.
        docked === "krama" ? null : <KramaTab />
      ) : tab === "lipi" ? (
        <LipiSearch tools={docked !== "lipi"} />
      ) : tab === "shastra" ? (
        <ShastraHomeSearch browse={!docked} />
      ) : (
        <>
          <form
            role="search"
            action="/kosha"
            onSubmit={(event) => {
              event.preventDefault();
              if (hasQuery && results[0]) router.push(`/entry/${results[0].slug}`);
            }}
            className="relative w-full max-w-xl"
          >
            <input
              ref={inputRef}
              type="text"
              name="q"
              value={state.q}
              onChange={(event) => update({ q: event.target.value })}
              onKeyDown={onInputKeyDown}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder={placeholder}
              aria-label={PLACEHOLDER[lang]}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
              className="h-12 w-full border border-stone-300 bg-transparent px-4 pr-11 outline-none transition-colors placeholder:text-muted focus:border-accent dark:border-stone-700"
            />
            {state.q ? (
              <button
                type="button"
                onClick={() => {
                  update({ q: "" });
                  inputRef.current?.focus();
                }}
                aria-label={lang === "bn" ? "মুছুন" : "Clear"}
                className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center text-muted hover:text-accent"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <kbd
                aria-hidden="true"
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-mono text-xs text-muted"
              >
                /
              </kbd>
            )}
          </form>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2 text-xs text-stone-600 dark:text-stone-400">
            <FilterSelect
              label={{ value: "", bn: "ধারণা", en: "Concept" }}
              value={state.concept}
              onChange={(concept) => update({ concept })}
              options={CONCEPTS}
              isEmpty={(value) => !rows.some((row) => row.concepts.includes(value))}
            />
            <FilterSelect
              label={{ value: "", bn: "ধ্বনিমাধুর্য", en: "Sound" }}
              value={state.sound}
              onChange={(sound) => update({ sound })}
              options={[...SOUNDS, ...syllableOptions]}
              isEmpty={(value) =>
                !/^\d+$/.test(value) && !rows.some((row) => row.vibe === value)
              }
            />
            <FilterSelect
              label={{ value: "", bn: "লিঙ্গ", en: "Gender" }}
              value={state.gender}
              onChange={(gender) => update({ gender: gender === "all" ? "" : gender })}
              options={[{ value: "all", bn: "সকল", en: "All" }, ...GENDERS]}
              isEmpty={(value) => value !== "all" && !rows.some((row) => row.gender === value)}
            />
          </div>
          {/* On /kosha itself the index of them all is under the bar already. */}
          {!listing && <SeeAll href="/kosha" bn="সব ভুক্তি দেখুন" en="See all entries" />}
        </>
      )}
      </div>
    </div>

      {listing &&
        (isActive ? (
        <main className="flex flex-1 flex-col items-center px-4 pb-10">
          {isActive && (
            <ResultSummary
              count={results.length}
              onClear={() => {
                update(EMPTY_STATE);
                inputRef.current?.focus();
              }}
            />
          )}

          {isActive && results.length === 0 && <AncientGlyph state="empty" size={72} className="mt-8" />}

          {isActive && results.length > 0 && (
            <ul
              ref={listRef}
              onKeyDown={onListKeyDown}
              // While the input has focus, tint the row that Enter will open.
              className={`w-full max-w-xl divide-y divide-stone-200 dark:divide-stone-800 ${
                hasQuery && focused ? "[&>li:first-child>a]:bg-stone-100 dark:[&>li:first-child>a]:bg-stone-900" : ""
              }`}
            >
              {results.map((row) => (
                <ResultRow key={row.slug} row={row} />
              ))}
            </ul>
          )}
        </main>
        ) : (
          children
        ))}
    </>
  );
}
