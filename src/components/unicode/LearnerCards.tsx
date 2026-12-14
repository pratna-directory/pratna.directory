"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import T from "@/components/i18n/T";
import {
  isAtomic,
  levelBadges,
  radicalOf,
  readingOf,
  studyHref,
  tierOf,
  type CjkIndex,
  type CjkRecord,
  type CjkWord,
  type StrokeData,
  type StudyTarget,
} from "@/lib/unicode/cjk";
import { loadCjkIndex, loadCjkRecord, loadStrokes } from "@/lib/unicode/load";
import HanFont from "./HanFont";
import IdsTree from "./IdsTree";
import { UL } from "@/lib/unicode/labels";
import { Card, Row } from "./InspectorParts";
import L from "./L";
import Speak from "./Speak";
import StrokePlayer from "./StrokePlayer";

/** On the study page, its links change what it shows instead of loading the page again. */
export interface StudyLinks {
  open: (target: StudyTarget, cp: number) => void;
}

const PILL =
  "inline-flex items-center border border-stone-300 px-1.5 py-0.5 text-xs hover:border-accent hover:text-accent dark:border-stone-700";

function StudyLink({ target, cp, study, className, children }: { target: StudyTarget; cp: number; study?: StudyLinks; className: string; children: ReactNode }) {
  if (study) {
    return (
      <button type="button" onClick={() => study.open(target, cp)} className={className}>
        {children}
      </button>
    );
  }
  return (
    <Link href={studyHref(target, cp)} className={className}>
      {children}
    </Link>
  );
}

/** A word with each of its characters linked, its reading, meaning and level. */
export function WordRow({ word, onGo }: { word: CjkWord; onGo: (cp: number) => void }) {
  return (
    <li className="flex items-start gap-2 py-1">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-base">
            {[...word.w].map((char, index) => (
              <button key={index} type="button" onClick={() => onGo(char.codePointAt(0)!)} className="hover:text-accent">
                {char}
              </button>
            ))}
          </span>
          {readingOf(word) && <span className="text-xs text-muted">{readingOf(word)}</span>}
          <Speak text={word.w} lang={word.r ? "ja-JP" : "zh-CN"} className="self-center" />
        </div>
        {word.m && <p className="text-xs text-stone-600 dark:text-stone-400">{word.m}</p>}
      </div>
      {word.lvl && <span className="shrink-0 border border-stone-300 px-1 text-[0.65rem] text-muted dark:border-stone-700">{word.lvl}</span>}
    </li>
  );
}

/**
 * What a learner wants to know about a Chinese character: which lists teach it, its readings and meanings,
 * how it's put together, words it's in, and its stroke order. Shown for every Han character with a radical,
 * fully for the 4,908 that a school or proficiency list teaches.
 */
export default function LearnerCards({ cp, rs, onGo, study }: { cp: number; rs?: string; onGo: (cp: number) => void; study?: StudyLinks }) {
  const [index, setIndex] = useState<CjkIndex | null>(null);
  const [record, setRecord] = useState<CjkRecord | undefined>();
  const [strokes, setStrokes] = useState<StrokeData | undefined>();

  useEffect(() => {
    let current = true;
    setRecord(undefined);
    setStrokes(undefined);
    loadCjkIndex()
      .then((loaded) => {
        if (!current) return;
        setIndex(loaded);
        loadCjkRecord(loaded, cp).then((each) => current && setRecord(each)).catch(() => {});
        loadStrokes(loaded, cp).then((each) => current && setStrokes(each)).catch(() => {});
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [cp]);

  if (!index) return null;
  const radical = radicalOf(rs);
  const radicalInfo = radical ? index.radicals[radical.radical - 1] : undefined;
  if (!record && !radicalInfo && !strokes) return null;
  const char = String.fromCodePoint(cp);

  return (
    <>
      <Card of={UL.learner.title}>
        {record && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {levelBadges(record).map((badge) => {
              const tier = index.schemas[badge.schema][tierOf(index, badge.schema, cp)]?.tier;
              const label = <T bn={badge.bn} en={badge.en} />;
              return tier ? (
                <StudyLink key={badge.schema} target={{ schema: badge.schema, tier }} cp={cp} study={study} className={PILL}>
                  {label}
                </StudyLink>
              ) : (
                <span key={badge.schema} className={PILL}>
                  {label}
                </span>
              );
            })}
          </div>
        )}
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          {radical && radicalInfo && (
            <Row of={UL.learner.radical}>
              <StudyLink target={{ radical: radical.radical }} cp={cp} study={study} className="inline-flex items-baseline gap-1.5 text-left hover:text-accent">
                <span className="text-base">{radicalInfo.char}</span>
                <span className="underline decoration-1 underline-offset-2">
                  {radical.radical} · {radicalInfo.name}
                </span>
                <span className="text-xs text-muted">
                  <L of={UL.learner.residual} values={{ n: radical.residual }} />
                </span>
              </StudyLink>
            </Row>
          )}
          {record?.pinyin && (
            <Row of={UL.learner.mandarin}>
              <span className="inline-flex items-center gap-1">
                {record.pinyin}
                <Speak text={char} lang="zh-CN" />
              </span>
            </Row>
          )}
          {record?.definition && (
            <Row of={UL.learner.meaning}>
              {record.definition}
            </Row>
          )}
          {record?.kanji && (record.kanji.on || record.kanji.kun) && (
            <Row of={UL.learner.japanese_readings}>
              <span className="inline-flex flex-wrap items-center gap-x-2">
                {record.kanji.on && (
                  <span>
                    <span className="text-xs text-muted">on </span>
                    {record.kanji.on}
                  </span>
                )}
                {record.kanji.kun && (
                  <span>
                    <span className="text-xs text-muted">kun </span>
                    {record.kanji.kun}
                  </span>
                )}
                <Speak text={char} lang="ja-JP" />
              </span>
            </Row>
          )}
          {record?.kanji?.m && (
            <Row of={UL.learner.japanese_meaning}>
              {record.kanji.m}
            </Row>
          )}
        </dl>
      </Card>

      {record && !isAtomic(char, record.ids) && (
        <Card of={UL.learner.structure}>
          <HanFont script="Hans">
            <IdsTree ids={record.ids!} onGo={onGo} />
          </HanFont>
        </Card>
      )}

      {record?.words && record.words.length > 0 && (
        <Card of={UL.learner.words}>
          <HanFont script="Hans">
            <ul className="divide-y divide-stone-200 dark:divide-stone-800">
              {record.words.map((word, position) => (
                <WordRow key={`${word.w}-${position}`} word={word} onGo={onGo} />
              ))}
            </ul>
          </HanFont>
        </Card>
      )}

      {strokes && (
        <Card of={UL.learner.stroke_order}>
          <StrokePlayer cp={cp} data={strokes} />
        </Card>
      )}
    </>
  );
}
