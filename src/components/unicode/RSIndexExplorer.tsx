"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, RotateCcw, Search, Star } from "lucide-react";
import { useLang } from "@/components/i18n/LanguageProvider";
import {
  ankiDeck,
  ankiTag,
  fontFor,
  isHan,
  levelBadges,
  radicalOf,
  readStudyParams,
  SCHEMA_IDS,
  SCHEMA_LABELS,
  studyHref,
  tierLabel,
  tierOf,
  type CjkIndex,
  type CjkRecord,
  type RadicalGroups,
  type SchemaId,
  type StudyTarget,
  type StudyView,
} from "@/lib/unicode/cjk";
import { formatCodePoint, parseCodePoint, recordIn } from "@/lib/unicode/codepoint";
import { loadCjkIndex, loadCjkRecords, loadMeta, loadPage, loadRadical, loadVocabulary } from "@/lib/unicode/load";
import { masteryOf, matches, progress, shuffled, type MasteryFilter } from "@/lib/unicode/mastery";
import type { CharRecord, UnicodeMeta } from "@/lib/unicode/types";
import CharacterInspector from "./CharacterInspector";
import FontSwitcher from "./FontSwitcher";
import { fill, UL } from "@/lib/unicode/labels";
import HanFont from "./HanFont";
import L, { useSay } from "./L";
import Writing from "@/components/brand/Writing";
import StudyDeck, { STATUS_LABELS } from "./StudyDeck";
import { useMastery } from "./useMastery";
import VocabularyList from "./VocabularyList";

type Schema = "kangxi" | SchemaId;

const SELECT =
  "h-8 min-w-0 max-w-full border border-stone-300 bg-[var(--color-ground)] px-1.5 text-sm focus:border-accent dark:border-stone-700";
const ICON_BUTTON =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center border border-stone-300 hover:border-accent hover:text-accent disabled:opacity-30 dark:border-stone-700";
const BUTTON =
  "inline-flex h-8 shrink-0 items-center gap-1.5 border border-stone-300 px-2 text-sm hover:border-accent hover:text-accent disabled:opacity-30 dark:border-stone-700";
const GRID = "grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] border-l border-t border-stone-300 dark:border-stone-700";

const FILTERS: Array<{ value: MasteryFilter; bn: string; en: string }> = [
  { value: "all", ...UL.study.all_characters },
  { value: "unlearned", ...STATUS_LABELS.unlearned },
  { value: "learning", ...STATUS_LABELS.learning },
  { value: "review", ...STATUS_LABELS.review },
  { value: "mastered", ...STATUS_LABELS.mastered },
  { value: "starred", ...UL.study.starred },
];

const STATUS_OPACITY = { unlearned: 0, learning: 0.3, review: 0.6, mastered: 1 };

/**
 * Han characters for study: the Kangxi dictionary's 214 radicals, each with its characters by remaining
 * strokes, and the HSK, TOCFL, Jōyō, JLPT and frequency lists tier by tier, as a grid, flash cards or a word
 * list. Progress is kept in this browser.
 */
export default function RSIndexExplorer() {
  const { lang } = useLang();
  const t = useSay();
  const [index, setIndex] = useState<CjkIndex | null>(null);
  const [meta, setMeta] = useState<UnicodeMeta | null>(null);
  const [failed, setFailed] = useState(false);
  const [schema, setSchema] = useState<Schema>("kangxi");
  const [radical, setRadical] = useState(1);
  const [tier, setTier] = useState(0);
  const [view, setView] = useState<StudyView>("grid");
  const [filter, setFilter] = useState<MasteryFilter>("all");
  const [selected, setSelected] = useState(0x4e00);
  const [record, setRecord] = useState<CharRecord | undefined>();
  const [recordLoading, setRecordLoading] = useState(true);
  const [groups, setGroups] = useState<RadicalGroups | null>(null);
  const [order, setOrder] = useState<number[] | null>(null);
  const [find, setFind] = useState("");
  const [note, setNote] = useState<{ bn: string; en: string } | null>(null);
  const [parts, setParts] = useState<Array<{ cp: number; record?: CjkRecord }> | null>(null);
  const [scrollTo, setScrollTo] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const { store, grade, toggleStar, reset } = useMastery();
  const inspectorRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const ready = useRef(false);

  // The data, and where the address says to start.
  useEffect(() => {
    Promise.all([loadCjkIndex(), loadMeta()])
      .then(([loadedIndex, loadedMeta]) => {
        const { target, cp, view: startView } = readStudyParams(window.location.search);
        if (target && "radical" in target) {
          setRadical(target.radical);
        } else if (target) {
          setSchema(target.schema);
          const found = loadedIndex.schemas[target.schema].findIndex((each) => each.tier === target.tier);
          setTier(Math.max(0, found));
          setView(startView);
        }
        if (cp !== null) {
          setSelected(cp);
          setScrollTo(cp);
        } else if (target && !("radical" in target)) {
          const found = loadedIndex.schemas[target.schema].find((each) => each.tier === target.tier) ?? loadedIndex.schemas[target.schema][0];
          if (found.cps[0]) setSelected(found.cps[0]);
        }
        setIndex(loadedIndex);
        setMeta(loadedMeta);
        ready.current = true;
      })
      .catch(() => setFailed(true));
  }, []);

  // The selected character's Unicode record, for the inspector.
  useEffect(() => {
    if (!meta) return;
    let current = true;
    setRecordLoading(true);
    loadPage(meta, selected)
      .then((page) => current && setRecord(recordIn(page, selected)))
      .catch(() => current && setRecord(undefined))
      .finally(() => current && setRecordLoading(false));
    return () => {
      current = false;
    };
  }, [meta, selected]);

  // A radical's characters.
  useEffect(() => {
    // Waits for the address to be read, so the first radical isn't fetched for nothing.
    if (schema !== "kangxi" || !index) return;
    let current = true;
    setGroups(null);
    loadRadical(radical)
      .then((loaded) => current && setGroups(loaded))
      .catch(() => current && setGroups([]));
    return () => {
      current = false;
    };
  }, [schema, radical, index]);

  const tierInfo = schema !== "kangxi" && index ? index.schemas[schema][tier] : undefined;
  const cps = useMemo(() => (schema === "kangxi" ? (groups ?? []).flatMap((group) => group.cps) : (tierInfo?.cps ?? [])), [schema, groups, tierInfo]);
  const target: StudyTarget | null = schema === "kangxi" ? { radical } : tierInfo ? { schema, tier: tierInfo.tier } : null;
  const font = fontFor(schema);

  // The address follows what's on screen, so it can be shared.
  useEffect(() => {
    if (!ready.current || !target) return;
    window.history.replaceState(null, "", studyHref(target, selected, schema === "kangxi" ? "grid" : view));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schema, radical, tierInfo, selected, view]);

  // Bring a character found or linked to into view, once its grid is drawn.
  useEffect(() => {
    if (scrollTo === null || view !== "grid") return;
    const cell = contentRef.current?.querySelector<HTMLElement>(`[data-cp="${scrollTo}"]`);
    if (!cell) return;
    cell.scrollIntoView({ behavior: "smooth", block: "center" });
    setScrollTo(null);
  }, [scrollTo, cps, view]);

  // The deck is fixed when it's dealt, so grading a card doesn't move the others under the reader.
  const storeRef = useRef(store);
  storeRef.current = store;
  const deck = useMemo(
    () => (order ?? cps).filter((cp) => matches(masteryOf(storeRef.current, cp), filter)),
    [order, cps, filter]
  );

  const go = useCallback((cp: number, options: { scroll?: boolean } = {}) => {
    setSelected(cp);
    if (options.scroll && window.matchMedia("(max-width: 1023px)").matches) {
      setTimeout(() => inspectorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
    }
  }, []);

  const open = useCallback(
    (next: StudyTarget, cp: number) => {
      if (!index) return;
      setOrder(null);
      setParts(null);
      setNote(null);
      if ("radical" in next) {
        setSchema("kangxi");
        setRadical(next.radical);
        setView("grid");
      } else {
        setSchema(next.schema);
        setTier(Math.max(0, index.schemas[next.schema].findIndex((each) => each.tier === next.tier)));
      }
      setSelected(cp);
      setScrollTo(cp);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [index]
  );
  const study = useMemo(() => ({ open }), [open]);

  /** Finds where a character is filed in what's showing: its radical, or its tier of the list. */
  const locate = async (cp: number) => {
    if (!index || !meta) return;
    setSelected(cp);
    if (schema === "kangxi") {
      const page = await loadPage(meta, cp).catch(() => undefined);
      const found = radicalOf(recordIn(page, cp)?.uh?.rs);
      if (!found) {
        setNote(fill(UL.study.not_in_radicals, { cp: formatCodePoint(cp) }));
        return;
      }
      setRadical(found.radical);
    } else {
      const found = tierOf(index, schema, cp);
      if (found < 0) {
        const label = SCHEMA_LABELS[schema];
        const name = fill(UL.study.not_in_list, { char: String.fromCodePoint(cp), list: "{list}" });
        setNote({ bn: name.bn.replace("{list}", label.bn), en: name.en.replace("{list}", label.en) });
        return;
      }
      setTier(found);
      setOrder(null);
      setView("grid");
    }
    setScrollTo(cp);
  };

  const onFind = async (event: FormEvent) => {
    event.preventDefault();
    if (!index) return;
    const text = find.trim();
    setNote(null);
    setParts(null);
    if (!text) return;
    const chars = [...text];
    // A word is taken apart into its characters, each with the lists that teach it.
    if (chars.length > 1 && chars.every((char) => isHan(char.codePointAt(0)!))) {
      const found = chars.map((char) => char.codePointAt(0)!);
      const records = await loadCjkRecords(index, found).catch(() => new Map<number, CjkRecord>());
      setParts(found.map((cp) => ({ cp, record: records.get(cp) })));
      await locate(found[0]);
      return;
    }
    const cp = parseCodePoint(text);
    if (cp === null) {
      setNote(UL.study.find_help);
      return;
    }
    await locate(cp);
  };

  const exportDeck = async () => {
    if (!index || schema === "kangxi" || !tierInfo) return;
    setExporting(true);
    try {
      const [records, words] = await Promise.all([loadCjkRecords(index, tierInfo.cps), loadVocabulary(schema, tier)]);
      const text = ankiDeck(schema, tierInfo.tier, tierInfo.cps.map((cp) => ({ cp, record: records.get(cp) })), words);
      const url = URL.createObjectURL(new Blob([text], { type: "text/tab-separated-values;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `pratnakosha-${ankiTag(schema, tierInfo.tier)}.tsv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  if (failed) {
    return (
      <p className="text-sm text-muted">
        <L of={UL.page.load_failed} />
      </p>
    );
  }
  if (!index || !meta) {
    return (
      <Writing>
        <L of={UL.page.loading} />
      </Writing>
    );
  }

  const radicalInfo = index.radicals[radical - 1];
  const tiers = schema === "kangxi" ? [] : index.schemas[schema];
  const done = progress(cps, store);
  const byStrokes = new Map<number, typeof index.radicals>();
  for (const each of index.radicals) {
    if (!byStrokes.has(each.strokes)) byStrokes.set(each.strokes, []);
    byStrokes.get(each.strokes)!.push(each);
  }

  const cell = (cp: number) => {
    const mastery = masteryOf(store, cp);
    const isSelected = cp === selected;
    return (
      <button
        key={cp}
        type="button"
        data-cp={cp}
        title={formatCodePoint(cp)}
        onClick={() => go(cp, { scroll: true })}
        className={`relative flex aspect-square min-w-0 items-center justify-center overflow-hidden border-b border-r border-stone-300 text-2xl dark:border-stone-700 ${
          isSelected ? "bg-accent text-[var(--color-ground)]" : "hover:bg-stone-100 dark:hover:bg-stone-900"
        }`}
      >
        {String.fromCodePoint(cp)}
        {mastery.status !== "unlearned" && (
          <span
            aria-hidden="true"
            className={`absolute inset-x-1.5 bottom-1 h-0.5 ${isSelected ? "bg-[var(--color-ground)]" : "bg-accent"}`}
            style={{ opacity: STATUS_OPACITY[mastery.status] }}
          />
        )}
        {mastery.starred && <Star aria-hidden="true" className={`absolute right-0.5 top-0.5 h-2.5 w-2.5 fill-current ${isSelected ? "" : "text-accent"}`} />}
      </button>
    );
  };
  const visible = (list: number[]) => (filter === "all" ? list : list.filter((cp) => matches(masteryOf(store, cp), filter)));

  return (
    <div>
      {/* What to show */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex w-full min-w-0 items-center gap-1.5 text-sm sm:w-auto">
          <span className="text-muted">
            <L of={UL.lists.label} />
          </span>
          <select
            className={`${SELECT} flex-1 sm:flex-none`}
            value={schema}
            onChange={(event) => {
              const next = event.target.value as Schema;
              setSchema(next);
              setTier(0);
              setOrder(null);
              setParts(null);
              setNote(null);
              if (next === "kangxi") setView("grid");
              else if (index.schemas[next][0]?.cps[0]) setSelected(index.schemas[next][0].cps[0]);
            }}
          >
            {(["kangxi", ...SCHEMA_IDS] as Schema[]).map((each) => (
              <option key={each} value={each}>
                {lang === "bn" ? SCHEMA_LABELS[each].bn : SCHEMA_LABELS[each].en}
              </option>
            ))}
          </select>
        </label>

        {schema === "kangxi" ? (
          <>
            <label className="flex w-full min-w-0 items-center gap-1.5 text-sm sm:w-auto sm:flex-1">
              <span className="text-muted">
                <L of={UL.study.radical} />
              </span>
              <select
                className={`${SELECT} flex-1`}
                value={radical}
                onChange={(event) => {
                  setRadical(Number(event.target.value));
                  setParts(null);
                  setNote(null);
                }}
              >
                {index.radicals.map((each) => (
                  <option key={each.num} value={each.num}>
                    {each.num} {each.char} {each.name} ({each.total})
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-1">
              <button type="button" className={ICON_BUTTON} aria-label={t(UL.study.previous_radical)} disabled={radical <= 1} onClick={() => setRadical(radical - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button type="button" className={ICON_BUTTON} aria-label={t(UL.study.next_radical)} disabled={radical >= 214} onClick={() => setRadical(radical + 1)}>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </>
        ) : (
          <>
            <label className="flex w-full min-w-0 items-center gap-1.5 text-sm sm:w-auto sm:flex-1">
              <span className="text-muted">
                <L of={UL.study.level} />
              </span>
              <select
                className={`${SELECT} flex-1`}
                value={tier}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setTier(next);
                  setOrder(null);
                  if (tiers[next]?.cps[0]) setSelected(tiers[next].cps[0]);
                }}
              >
                {tiers.map((each, position) => (
                  <option key={each.tier} value={position}>
                    {lang === "bn" ? tierLabel(schema, each.tier).bn : tierLabel(schema, each.tier).en} ({each.cps.length})
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-1">
              <button type="button" className={ICON_BUTTON} aria-label={t(UL.study.previous_level)} disabled={tier <= 0} onClick={() => (setTier(tier - 1), setOrder(null))}>
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                className={ICON_BUTTON}
                aria-label={t(UL.study.next_level)}
                disabled={tier >= tiers.length - 1}
                onClick={() => (setTier(tier + 1), setOrder(null))}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </>
        )}
      </div>

      <form onSubmit={onFind} className="mt-2 flex flex-wrap items-center gap-2">
        <label className="relative flex min-w-[12rem] flex-1 items-center">
          <Search aria-hidden="true" className="pointer-events-none absolute left-2 h-4 w-4 text-muted" />
          <input
            type="search"
            value={find}
            onChange={(event) => setFind(event.target.value)}
            placeholder={t(UL.study.find_placeholder)}
            aria-label={t(UL.study.find_label)}
            className="h-8 w-full border border-stone-300 bg-transparent pl-8 pr-2 text-sm outline-none focus:border-accent dark:border-stone-700"
          />
        </label>
        <button type="submit" className={BUTTON}>
          <L of={UL.study.find} />
        </button>
        <FontSwitcher className="w-full sm:w-auto" />
        {schema !== "kangxi" && (
          <div role="group" aria-label={t(UL.study.view)} className="flex">
            {(
              [
                ["grid", UL.study.view_grid],
                ["deck", UL.study.view_cards],
                ["vocab", UL.study.view_words],
              ] as const
            ).map(([value, label], position) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                onClick={() => setView(value)}
                className={`h-8 border border-stone-300 px-2.5 text-sm dark:border-stone-700 ${position > 0 ? "-ml-px" : ""} ${
                  view === value ? "relative z-10 border-accent bg-accent text-ground" : "hover:text-accent"
                }`}
              >
                <L of={label} />
              </button>
            ))}
          </div>
        )}
      </form>

      {note && <p className="mt-2 text-sm text-muted">{lang === "bn" ? note.bn : note.en}</p>}

      {parts && (
        <div className="mt-3 border border-stone-300 p-3 dark:border-stone-700">
          <p className="mb-2 text-xs text-muted">
            <L of={UL.study.word_parts} />
          </p>
          <HanFont script={font} className="flex flex-wrap gap-2">
            {parts.map(({ cp, record: each }, position) => (
              <button
                key={`${cp}-${position}`}
                type="button"
                onClick={() => locate(cp)}
                className={`flex items-center gap-2 border px-2 py-1 text-left hover:border-accent ${cp === selected ? "border-accent" : "border-stone-300 dark:border-stone-700"}`}
              >
                <span className="text-2xl leading-none">{String.fromCodePoint(cp)}</span>
                <span className="text-xs leading-tight">
                  {each?.pinyin && <span className="block">{each.pinyin}</span>}
                  <span className="block text-muted">
                    {each ? levelBadges(each).filter((badge) => badge.schema !== "zipf").map((badge) => (lang === "bn" ? badge.bn : badge.en)).join(" · ") : <L of={UL.learner.in_no_list} />}
                  </span>
                </span>
              </button>
            ))}
          </HanFont>
        </div>
      )}

      {schema === "kangxi" && (
        <details className="mt-3 border border-stone-300 dark:border-stone-700">
          <summary className="cursor-pointer select-none px-3 py-1.5 text-sm">
            <L of={UL.study.all_radicals} />
          </summary>
          <HanFont script="Hant" className="space-y-1 border-t border-stone-300 px-3 py-2 dark:border-stone-700">
            {[...byStrokes].map(([strokes, list]) => (
              <div key={strokes} className="flex items-start gap-2">
                <span className="w-6 shrink-0 pt-1 text-right font-mono text-xs text-muted">{strokes}</span>
                <div className="flex flex-wrap gap-0.5">
                  {list.map((each) => (
                    <button
                      key={each.num}
                      type="button"
                      title={`${each.num} · ${each.name} (${each.total})`}
                      onClick={() => {
                        setRadical(each.num);
                        setParts(null);
                        setNote(null);
                      }}
                      className={`h-8 min-w-[2rem] px-1 text-lg leading-none ${
                        each.num === radical ? "bg-accent text-[var(--color-ground)]" : "hover:bg-stone-100 dark:hover:bg-stone-900"
                      }`}
                    >
                      {each.char}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </HanFont>
        </details>
      )}

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div ref={contentRef} className="min-w-0">
          {/* Progress, for the lists */}
          {schema !== "kangxi" && tierInfo && (
            <div className="mb-3">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span>
                  <L of={UL.study.progress} values={{ total: done.total, learned: done.learned, percent: done.percent }} />
                </span>
                <span className="text-xs text-muted">
                  <L of={UL.study.progress_detail} values={{ mastered: done.mastered, starred: done.starred }} />
                </span>
                <span className="flex-1" />
                <select className={SELECT} value={filter} onChange={(event) => setFilter(event.target.value as MasteryFilter)} aria-label={t(UL.study.filter)}>
                  {FILTERS.map((each) => (
                    <option key={each.value} value={each.value}>
                      {lang === "bn" ? each.bn : each.en}
                    </option>
                  ))}
                </select>
                <button type="button" className={BUTTON} disabled={exporting} onClick={exportDeck} title={t(UL.study.anki_title)}>
                  <Download className="h-3.5 w-3.5" />
                  <L of={UL.study.anki} />
                </button>
                <button
                  type="button"
                  className={BUTTON}
                  disabled={done.learned === 0}
                  onClick={() => {
                    const message = t(UL.study.reset_confirm, { n: done.learned });
                    if (window.confirm(message)) reset(cps);
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <L of={UL.study.reset} />
                </button>
              </div>
              <div className="mt-2 h-1 overflow-hidden bg-stone-200 dark:bg-stone-800" role="progressbar" aria-valuenow={done.percent} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full bg-accent transition-[width]" style={{ width: `${done.percent}%` }} />
              </div>
            </div>
          )}

          {schema === "kangxi" ? (
            groups === null ? (
              <Writing>
                <L of={UL.page.loading} />
              </Writing>
            ) : (
              <>
                <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <HanFont script="Hant" className="text-3xl leading-none">
                    {radicalInfo.char}
                  </HanFont>
                  <span className="text-sm">
                    <L of={UL.study.radical_heading} values={{ n: radical, name: radicalInfo.name }} />
                  </span>
                  <span className="text-xs text-muted">
                    <L of={UL.study.radical_summary} values={{ strokes: radicalInfo.strokes, total: radicalInfo.total, groups: groups.length }} />
                  </span>
                  <span className="flex-1" />
                  <select
                    className={SELECT}
                    aria-label={t(UL.study.remaining)}
                    value=""
                    onChange={(event) => {
                      document.getElementById(`strokes-${event.target.value}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                  >
                    <option value="">{t(UL.study.remaining)}</option>
                    {groups.map((group) => (
                      <option key={group.s} value={group.s}>
                        + {group.s} ({group.cps.length})
                      </option>
                    ))}
                  </select>
                </div>
                <HanFont script={font} className="space-y-4">
                  {groups.map((group) => (
                    <section key={group.s} id={`strokes-${group.s}`} className="scroll-mt-20">
                      <h3 className="mb-1 flex items-baseline gap-2 text-xs text-muted">
                        <span>
                          <L of={UL.study.group_heading} values={{ radical: radicalInfo.char, n: group.s }} />
                        </span>
                        <span>{group.cps.length}</span>
                      </h3>
                      <div className={GRID}>{group.cps.map(cell)}</div>
                    </section>
                  ))}
                </HanFont>
              </>
            )
          ) : view === "deck" && tierInfo ? (
            <StudyDeck
              index={index}
              cards={deck}
              schema={schema}
              font={font}
              store={store}
              onGrade={grade}
              onStar={toggleStar}
              onShuffle={() => setOrder(shuffled(cps))}
              onInspect={setSelected}
            />
          ) : view === "vocab" && tierInfo ? (
            <VocabularyList schema={schema} tier={tier} font={font} onGo={(cp) => go(cp, { scroll: true })} />
          ) : tierInfo ? (
            visible(tierInfo.cps).length === 0 ? (
              <p className="text-sm text-muted">
                <L of={UL.study.no_characters} />
              </p>
            ) : (
              <HanFont script={font}>
                <div className={GRID}>{visible(tierInfo.cps).map(cell)}</div>
              </HanFont>
            )
          ) : null}

          <p className="mt-3 text-xs text-muted">
            {schema === "kangxi" ? (
              <L of={UL.study.kangxi_hint} />
            ) : (
              <L of={UL.study.list_hint} />
            )}
          </p>
        </div>

        <div ref={inspectorRef} className="scroll-mt-24 lg:sticky lg:top-16 lg:max-h-[calc(100vh-5rem)] lg:self-start lg:overflow-y-auto">
          <p className="mb-3 text-xs">
            <Link href={`/unicode/${formatCodePoint(selected)}`} className="underline decoration-1 underline-offset-2 hover:text-accent">
              <L of={UL.page.open_in_map} />
            </Link>
          </p>
          <CharacterInspector meta={meta} cp={selected} record={record} loading={recordLoading} onGo={(cp) => go(cp)} study={study} />
        </div>
      </div>
    </div>
  );
}
