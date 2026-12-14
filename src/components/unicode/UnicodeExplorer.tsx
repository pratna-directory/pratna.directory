"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Search } from "lucide-react";
import { UL } from "@/lib/unicode/labels";
import L, { useSay } from "./L";
import Writing from "@/components/brand/Writing";
import FontSwitcher from "./FontSwitcher";
import Glyph from "./Glyph";
import {
  blockOf,
  cellText,
  characterName,
  formatCodePoint,
  gridRange,
  parseCodePoint,
  PLANES,
  recordIn,
} from "@/lib/unicode/codepoint";
import { siteScript } from "@/lib/unicode/fonts";
import { loadMeta, loadPage, loadSearch } from "@/lib/unicode/load";
import { buildSearchIndex, searchCharacters, type SearchHit, type SearchIndex } from "@/lib/unicode/search";
import type { UnicodeMeta, UnicodePage } from "@/lib/unicode/types";
import CharacterInspector from "./CharacterInspector";

const SELECT =
  "h-8 min-w-0 max-w-full border border-stone-300 bg-[var(--color-ground)] px-1.5 text-sm focus:border-accent dark:border-stone-700";
const ICON_BUTTON =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center border border-stone-300 hover:border-accent hover:text-accent disabled:opacity-30 dark:border-stone-700";

/** Where the grid starts for a code point: its block's start, in steps of 256. */
function gridStartFor(cp: number, meta: UnicodeMeta): number {
  const block = blockOf(cp, meta);
  const base = block ? block.start : cp & ~0xff;
  return base + Math.floor((cp - base) / 256) * 256;
}

/** Columns the grid shows: 16, or 8 on a phone, so a tap still finds the right character. */
function useColumns(): number {
  const [columns, setColumns] = useState(16);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 640px)");
    const update = () => setColumns(query.matches ? 16 : 8);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return columns;
}

/**
 * Every Unicode character, block by block, with what the Unicode Character Database says about each.
 * The data comes from public/unicode, a page of 256 code points at a time.
 */
export default function UnicodeExplorer({ initialCp }: { initialCp?: number }) {
  const t = useSay();
  const [meta, setMeta] = useState<UnicodeMeta | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState(initialCp ?? 0x995);
  const [gridStart, setGridStart] = useState<number | null>(null);
  const [pages, setPages] = useState<Record<number, UnicodePage | undefined>>({});
  const [loadingPages, setLoadingPages] = useState<Set<number>>(new Set());
  const [version, setVersion] = useState("all");
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [indexLoading, setIndexLoading] = useState(false);
  const columns = useColumns();
  const inspectorRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    // /unicode?text=সারা opens with that text taken apart, at its first character: an entry's forms link here.
    const text = initialCp === undefined ? new URLSearchParams(window.location.search).get("text")?.trim() : undefined;
    // Offline, the service worker may answer with a saved copy of another character's page: the address says which.
    const inPath = window.location.pathname.match(/^\/unicode\/([^/]+)$/)?.[1];
    const fromPath = inPath ? parseCodePoint(decodeURIComponent(inPath)) : null;
    const startCp = fromPath ?? initialCp;
    if (fromPath !== null && fromPath !== initialCp) {
      setSelected(fromPath);
    }
    const first = text ? text.codePointAt(0) : undefined;
    if (text) {
      setQuery(text);
      setSelected(first!);
    }
    loadMeta()
      .then((loaded) => {
        setMeta(loaded);
        setGridStart(gridStartFor(first ?? startCp ?? 0x995, loaded));
      })
      .catch(() => setFailed(true));
  }, [initialCp]);

  const ensurePage = useCallback(
    (cp: number) => {
      if (!meta) return;
      const page = cp >> 8;
      if (page in pages || loadingPages.has(page)) return;
      setLoadingPages((current) => new Set(current).add(page));
      loadPage(meta, cp)
        .then((loaded) => setPages((current) => ({ ...current, [page]: loaded })))
        .catch(() => setPages((current) => ({ ...current, [page]: undefined })))
        .finally(() =>
          setLoadingPages((current) => {
            const next = new Set(current);
            next.delete(page);
            return next;
          })
        );
    },
    [meta, pages, loadingPages]
  );

  const block = meta && gridStart !== null ? blockOf(gridStart, meta) : undefined;
  const gridEnd = block ? block.end : gridStart !== null ? gridStart + 255 : 0;
  const cells = useMemo(() => (gridStart === null ? [] : gridRange(gridStart, gridEnd)), [gridStart, gridEnd]);

  // The grid's pages, and the selected character's.
  useEffect(() => {
    if (!meta || cells.length === 0) return;
    ensurePage(cells[0]);
    ensurePage(cells[cells.length - 1]);
    ensurePage(selected);
  }, [meta, cells, selected, ensurePage]);

  const go = useCallback(
    (cp: number, options: { scroll?: boolean } = {}) => {
      if (!meta) return;
      moved.current = true;
      setSelected(cp);
      setGridStart(gridStartFor(cp, meta));
      // The address follows the character, so it can be shared.
      window.history.replaceState(null, "", `/unicode/${formatCodePoint(cp)}`);
      if (options.scroll && window.matchMedia("(max-width: 1023px)").matches) {
        setTimeout(() => inspectorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
      }
    },
    [meta]
  );

  // Search: names load the first time someone types.
  useEffect(() => {
    if (!query.trim() || index || indexLoading) return;
    setIndexLoading(true);
    loadSearch()
      .then(([names, han]) => setIndex(buildSearchIndex(names, han)))
      .finally(() => setIndexLoading(false));
  }, [query, index, indexLoading]);

  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query), 200);
    return () => clearTimeout(timer);
  }, [query]);

  const hits: SearchHit[] = useMemo(() => {
    const text = debounced.trim();
    if (!text) return [];
    const direct = parseCodePoint(text);
    // Text in another script, such as সারা, is taken apart into its characters.
    const nameOf = (cp: number) => index?.names.find(([each]) => each === cp)?.[1] ?? "";
    const characters =
      [...text].length > 1 && /[^\x00-\x7F]/.test(text)
        ? [...text].map((char) => ({ cp: char.codePointAt(0)!, label: nameOf(char.codePointAt(0)!), kind: "name" as const }))
        : [];
    const named = index && characters.length === 0 ? searchCharacters(text, index) : [];
    return [...(direct !== null ? [{ cp: direct, label: "" }] : []), ...characters, ...named];
  }, [debounced, index]);

  if (failed) {
    return (
      <p className="text-sm text-muted">
        <L of={UL.page.load_failed} />
      </p>
    );
  }
  if (!meta || gridStart === null) {
    return (
      <Writing>
        <L of={UL.page.loading} />
      </Writing>
    );
  }

  const plane = gridStart >> 16;
  const planeBlocks = meta.blocks.filter((each) => each.plane === plane);
  const blockIndex = block ? meta.blocks.indexOf(block) : -1;
  const selectedRecord = recordIn(pages[selected >> 8], selected);

  const onGridKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const next = Math.min(0x10ffff, Math.max(0, selected + step));
    go(next);
    setTimeout(() => gridRef.current?.querySelector<HTMLButtonElement>(`[data-cp="${next}"]`)?.focus(), 0);
  };

  return (
    <div>
      {/* Where to look */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex w-full min-w-0 items-center gap-1.5 text-sm sm:w-auto">
          <span className="text-muted">
            <L of={UL.map.plane} />
          </span>
          <select
            className={`${SELECT} flex-1 sm:flex-none`}
            value={plane}
            onChange={(event) => {
              const first = meta.blocks.find((each) => each.plane === Number(event.target.value));
              if (first) go(first.start);
            }}
          >
            {PLANES.map((each) => (
              <option key={each.id} value={each.id}>
                {each.id} · {each.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex w-full min-w-0 items-center gap-1.5 text-sm sm:w-auto sm:flex-1">
          <span className="text-muted">
            <L of={UL.map.block} />
          </span>
          <select className={`${SELECT} flex-1`} value={block?.start ?? ""} onChange={(event) => go(Number(event.target.value))}>
            {!block && <option value="">–</option>}
            {planeBlocks.map((each) => (
              <option key={each.start} value={each.start}>
                {each.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className={ICON_BUTTON}
            aria-label={t(UL.map.previous_block)}
            disabled={blockIndex <= 0}
            onClick={() => go(meta.blocks[blockIndex - 1].start)}
          >
            <ChevronsLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={ICON_BUTTON}
            aria-label={t(UL.map.previous_256)}
            disabled={!block || gridStart <= block.start}
            onClick={() => go(gridStart - 256)}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={ICON_BUTTON}
            aria-label={t(UL.map.next_256)}
            disabled={!block || gridStart + 256 > block.end}
            onClick={() => go(gridStart + 256)}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={ICON_BUTTON}
            aria-label={t(UL.map.next_block)}
            disabled={blockIndex >= meta.blocks.length - 1}
            onClick={() => go(meta.blocks[blockIndex + 1].start)}
          >
            <ChevronsRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label className="relative flex min-w-[12rem] flex-1 items-center">
          <Search aria-hidden="true" className="pointer-events-none absolute left-2 h-4 w-4 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t(UL.map.search_placeholder)}
            aria-label={t(UL.map.search_label)}
            className="h-8 w-full border border-stone-300 bg-transparent pl-8 pr-2 text-sm outline-none focus:border-accent dark:border-stone-700"
          />
        </label>
        <label className="flex items-center gap-1.5 text-sm">
          <span className="text-muted">
            <L of={UL.map.added_in} />
          </span>
          <select className={SELECT} value={version} onChange={(event) => setVersion(event.target.value)}>
            <option value="all">{t(UL.map.any_version)}</option>
            {[...meta.versions].reverse().map((each) => (
              <option key={each} value={each}>
                Unicode {each}
              </option>
            ))}
          </select>
        </label>
        <FontSwitcher className="w-full sm:w-auto" />
      </div>

      {query.trim() && (
        <div className="mt-2 max-h-64 overflow-y-auto border border-stone-300 text-sm dark:border-stone-700">
          {hits.length === 0 ? (
            <p className="px-3 py-2 text-muted">
              {indexLoading || !index ? (
                <Writing inline>
                  <L of={UL.map.searching} />
                </Writing>
              ) : (
                <L of={UL.map.nothing_found} />
              )}
            </p>
          ) : (
            <ul>
              {hits.map((hit, position) => (
                <li key={`${hit.cp}-${position}`}>
                  <button
                    type="button"
                    onClick={() => go(hit.cp, { scroll: true })}
                    className="flex w-full items-baseline gap-3 px-3 py-1.5 text-left hover:bg-stone-100 dark:hover:bg-stone-900"
                  >
                    <span className="w-8 shrink-0 text-center text-lg">{String.fromCodePoint(hit.cp)}</span>
                    <span className="w-20 shrink-0 font-mono text-xs text-accent">{formatCodePoint(hit.cp)}</span>
                    <span className={`min-w-0 truncate text-xs text-muted ${hit.kind === "name" ? "font-mono uppercase" : ""}`}>{hit.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          <p className="mb-2 flex flex-wrap items-baseline gap-x-2 text-sm">
            <span>{block?.name ?? <L of={UL.map.no_block} />}</span>
            <span className="font-mono text-xs text-muted">
              {formatCodePoint(cells[0])}–{formatCodePoint(cells[cells.length - 1])}
            </span>
            {block && (
              <span className="text-xs text-muted">
                <L of={UL.page.title} /> {block.age}
              </span>
            )}
          </p>
          <div
            ref={gridRef}
            role="grid"
            aria-label={block?.name}
            onKeyDown={onGridKey}
            className="grid grid-cols-[repeat(8,minmax(0,1fr))] border-l border-t border-stone-300 dark:border-stone-700 sm:grid-cols-[repeat(16,minmax(0,1fr))]"
          >
            {cells.map((cp) => {
              const page = pages[cp >> 8];
              const record = recordIn(page, cp);
              const shown = record ? cellText(cp, record) : null;
              const dim = version !== "all" && record?.a !== version;
              const isSelected = cp === selected;
              return (
                <button
                  key={cp}
                  type="button"
                  data-cp={cp}
                  role="gridcell"
                  aria-selected={isSelected}
                  tabIndex={isSelected ? 0 : -1}
                  title={`${formatCodePoint(cp)} ${characterName(cp, record, meta.namedRanges)}`}
                  onClick={() => go(cp, { scroll: true })}
                  className={`relative flex aspect-square min-w-0 items-center justify-center overflow-hidden border-b border-r border-stone-300 dark:border-stone-700 ${
                    isSelected ? "bg-accent text-[var(--color-ground)]" : record ? "hover:bg-stone-100 dark:hover:bg-stone-900" : "bg-[rgba(120,113,108,0.08)]"
                  } ${dim && !isSelected ? "opacity-20" : ""}`}
                >
                  {shown &&
                    (shown.stand_in ? (
                      <span className="font-mono text-[0.6rem] leading-none">{shown.text}</span>
                    ) : (
                      <Glyph text={shown.text} script={siteScript(record?.s)} size="xl" />
                    ))}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted">
            <L of={UL.map.grid_hint} />
          </p>
        </div>

        <div ref={inspectorRef} className="scroll-mt-24 lg:sticky lg:top-16 lg:self-start">
          <CharacterInspector
            meta={meta}
            cp={selected}
            record={selectedRecord}
            loading={!(selected >> 8 in pages)}
            onGo={(cp) => go(cp)}
          />
        </div>
      </div>
    </div>
  );
}
