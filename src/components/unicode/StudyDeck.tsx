"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight, Shuffle, Star } from "lucide-react";
import { UL, type Label } from "@/lib/unicode/labels";
import L, { useSay } from "./L";
import Writing from "@/components/brand/Writing";
import { readingOf, type CjkIndex, type CjkRecord, type SchemaId } from "@/lib/unicode/cjk";
import { loadCjkRecord } from "@/lib/unicode/load";
import { masteryOf, type Grade, type MasteryStatus, type MasteryStore } from "@/lib/unicode/mastery";
import HanFont from "./HanFont";
import Speak from "./Speak";

const BUTTON =
  "inline-flex h-8 items-center justify-center gap-1 border border-stone-300 px-2 text-sm hover:border-accent hover:text-accent disabled:opacity-30 dark:border-stone-700";

export const STATUS_LABELS: Record<MasteryStatus, Label> = {
  unlearned: UL.study.unlearned,
  learning: UL.study.learning,
  review: UL.study.review,
  mastered: UL.study.mastered,
};

const GRADES: Array<{ grade: Grade; key: string; label: Label }> = [
  { grade: "again", key: "1", label: UL.study.again },
  { grade: "hard", key: "2", label: UL.study.hard },
  { grade: "good", key: "3", label: UL.study.good },
  { grade: "easy", key: "4", label: UL.study.easy },
];

/**
 * Flash cards for a tier: the character first, then, turned over, its readings, meanings and a few words.
 * Grading a card saves how well it's known and moves on. Keys: space turns the card, 1–4 grade it, arrows move.
 */
export default function StudyDeck({
  index,
  cards,
  schema,
  font,
  store,
  onGrade,
  onStar,
  onShuffle,
  onInspect,
}: {
  index: CjkIndex;
  cards: number[];
  schema: SchemaId;
  font: "Hans" | "Hant" | "Jpan";
  store: MasteryStore;
  onGrade: (cp: number, grade: Grade) => void;
  onStar: (cp: number) => void;
  onShuffle: () => void;
  onInspect: (cp: number) => void;
}) {
  const t = useSay();
  const [position, setPosition] = useState(0);
  const [turned, setTurned] = useState(false);
  const [record, setRecord] = useState<CjkRecord | undefined>();
  const cp = cards[Math.min(position, cards.length - 1)];

  useEffect(() => {
    setPosition(0);
    setTurned(false);
  }, [cards]);

  useEffect(() => {
    if (cp === undefined) return;
    let current = true;
    setRecord(undefined);
    loadCjkRecord(index, cp).then((each) => current && setRecord(each)).catch(() => {});
    // The next card's page, so turning to it is instant.
    const next = cards[position + 1];
    if (next !== undefined) loadCjkRecord(index, next).catch(() => {});
    onInspect(cp);
    return () => {
      current = false;
    };
    // onInspect changes with every render of the page; the card is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cp, index]);

  if (cards.length === 0) {
    return (
      <p className="border border-stone-300 px-4 py-10 text-center text-sm text-muted dark:border-stone-700">
        <L of={UL.study.no_cards} />
      </p>
    );
  }

  const mastery = masteryOf(store, cp);
  const japanese = schema === "joyo" || schema === "jlpt";
  const move = (step: number) => {
    setPosition((current) => Math.max(0, Math.min(cards.length - 1, current + step)));
    setTurned(false);
  };
  const give = (grade: Grade) => {
    onGrade(cp, grade);
    if (position < cards.length - 1) move(1);
    else setTurned(false);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      setTurned(!turned);
    } else if (event.key === "ArrowRight") move(1);
    else if (event.key === "ArrowLeft") move(-1);
    else if (turned) {
      const chosen = GRADES.find((each) => each.key === event.key);
      if (chosen) give(chosen.grade);
    }
  };

  const reading = japanese
    ? [record?.kanji?.on, record?.kanji?.kun].filter(Boolean).join(" · ") || record?.pinyin
    : record?.pinyin || [record?.kanji?.on, record?.kanji?.kun].filter(Boolean).join(" · ");
  const meaning = japanese ? record?.kanji?.m || record?.definition : record?.definition || record?.kanji?.m;
  // Words in the list's own language first: Japanese words for a Japanese list.
  const inLanguage = (word: { p?: string; r?: string }) => (japanese ? Boolean(word.r) : Boolean(word.p));
  const words = [...(record?.words ?? [])].sort((a, b) => Number(inLanguage(b)) - Number(inLanguage(a))).slice(0, 4);

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted">
        <span>
          <L of={UL.study.card_counter} values={{ n: position + 1, total: cards.length }} />
        </span>
        <span>·</span>
        <L of={STATUS_LABELS[mastery.status]} />
        <span className="flex-1" />
        <button type="button" className={BUTTON} onClick={onShuffle}>
          <Shuffle className="h-3.5 w-3.5" />
          <L of={UL.study.shuffle} />
        </button>
        <button
          type="button"
          className={`${BUTTON} ${mastery.starred ? "border-accent text-accent" : ""}`}
          aria-pressed={mastery.starred}
          onClick={() => onStar(cp)}
        >
          <Star className={`h-3.5 w-3.5 ${mastery.starred ? "fill-current" : ""}`} />
          <L of={UL.study.star} />
        </button>
      </div>

      <div
        tabIndex={0}
        role="button"
        aria-label={t(UL.study.turn_card)}
        onKeyDown={onKey}
        onClick={() => setTurned(!turned)}
        className="flex min-h-[18rem] cursor-pointer flex-col items-center justify-center border border-stone-300 px-4 py-6 text-center outline-none focus-visible:border-accent dark:border-stone-700"
      >
        <HanFont script={font}>
          <span className="block text-7xl leading-tight sm:text-8xl">{String.fromCodePoint(cp)}</span>
        </HanFont>
        {!turned ? (
          <p className="mt-4 text-xs text-muted">
            <L of={UL.study.tap_for_answer} />
          </p>
        ) : (
          <div className="mt-4 w-full max-w-md" onClick={(event) => event.stopPropagation()}>
            {record ? (
              <>
                <p className="flex items-center justify-center gap-1 text-lg">
                  {reading}
                  <Speak text={String.fromCodePoint(cp)} lang={japanese ? "ja-JP" : "zh-CN"} />
                </p>
                {meaning && <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">{meaning}</p>}
                {words.length > 0 && (
                  <HanFont script={font} className="mt-3 border-t border-stone-200 pt-2 text-left text-sm dark:border-stone-800">
                    <ul className="space-y-1">
                      {words.map((word, each) => (
                        <li key={`${word.w}-${each}`} className="flex flex-wrap items-baseline gap-x-2">
                          <span className="text-base">{word.w}</span>
                          <span className="text-xs text-muted">{readingOf(word)}</span>
                          {word.m && <span className="min-w-0 text-xs text-stone-600 dark:text-stone-400">{word.m}</span>}
                        </li>
                      ))}
                    </ul>
                  </HanFont>
                )}
              </>
            ) : (
              <Writing>
                <L of={UL.page.loading} />
              </Writing>
            )}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className={BUTTON} aria-label={t(UL.study.previous_card)} disabled={position === 0} onClick={() => move(-1)}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        {turned ? (
          GRADES.map((each) => (
            <button key={each.grade} type="button" className={`${BUTTON} flex-1`} onClick={() => give(each.grade)}>
              <L of={each.label} />
              <kbd className="hidden font-mono text-[0.65rem] text-muted sm:inline">{each.key}</kbd>
            </button>
          ))
        ) : (
          <button type="button" className={`${BUTTON} flex-1`} onClick={() => setTurned(true)}>
            <L of={UL.study.show_answer} />
          </button>
        )}
        <button
          type="button"
          className={BUTTON}
          aria-label={t(UL.study.next_card)}
          disabled={position >= cards.length - 1}
          onClick={() => move(1)}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
