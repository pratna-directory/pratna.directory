"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Check, Copy } from "lucide-react";
import { useLang } from "@/components/i18n/LanguageProvider";
import { toBnDigits } from "@/lib/format";
import { onDemandFor } from "@/lib/fonts/onDemand";
import { cuneiformText, fromCuneiform, nameOf, toCuneiform, wordText, type CuneifyData, type ForwardLine, type Lang, type ReverseSign } from "@/lib/cuneiform/cuneify";
import { formatCodePoint } from "@/lib/unicode/codepoint";
import { UL, type Label } from "@/lib/unicode/labels";
import { loadContext, loadCuneify, loadHands } from "@/lib/unicode/load";
import type { ContextModel } from "@/lib/cuneiform/context";
import CharacterDrawer from "./CharacterDrawer";
import L, { useSay } from "./L";

type Direction = "to" | "from";
type Hand = "site" | "na" | "nb" | "ob" | "obm" | "hit";
// The hands offered; the choice shows when there is more than one.
const HANDS: readonly Hand[] = ["site"];
const HAND_LABELS: Record<Hand, Label> = {
  site: UL.cuneify.hand_site,
  na: UL.cuneify.hand_na,
  nb: UL.cuneify.hand_nb,
  ob: UL.cuneify.hand_ob,
  obm: UL.cuneify.hand_obm,
  hit: UL.cuneify.hand_hit,
};
/** More characters than this and only the first are read: each sign is a row of the table. */
const LIMIT = 2000;
const XSUX = onDemandFor("Xsux")!;
const BUTTON = "inline-flex h-7 items-center gap-1.5 border border-stone-300 px-2 text-xs hover:border-accent hover:text-accent dark:border-stone-700";

/** Sharp buttons, one chosen, the chosen one inverted. */
export function Choice<T extends string>({ label, options, value, onPick }: { label: Label; options: Array<{ id: T; label: Label }>; value: T; onPick: (id: T) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted" title={label.about?.en}>
        <L of={label} />
      </span>
      <div role="radiogroup" aria-label={label.en} className="inline-flex flex-wrap border border-stone-300 dark:border-stone-700">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={option.id === value}
            onClick={() => onPick(option.id)}
            className={`inline-flex h-8 items-center px-2.5 transition-colors ${option.id === value ? "bg-accent text-ground" : "text-stone-600 hover:text-accent dark:text-stone-400"}`}
          >
            <L of={option.label} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        })
      }
      className={BUTTON}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-accent" /> : <Copy className="h-3.5 w-3.5" />}
      <L of={copied ? UL.page.copied : UL.page.copy} />
    </button>
  );
}

/** Which signs a hand's font has, from its ranges. */
const covers = (ranges: Array<[number, number]> | undefined, sign: string) =>
  !ranges || [...sign].every((char) => ranges.some(([from, to]) => char.codePointAt(0)! >= from && char.codePointAt(0)! <= to));

/**
 * The Cuneify page: transliteration to cuneiform and back, by src/lib/cuneiform/cuneify.ts. Each sign is a row of
 * a table below the result, with its other choices (the other signs a reading can be, the other readings a sign can
 * have) to pick from; a sign opens in the inspector's drawer. Cuneiform made here keeps its readings, so turned
 * around it reads as it was written. The address keeps the text and the settings, so it can be shared.
 */
export default function CuneifyTool() {
  const t = useSay();
  const { lang: uiLang } = useLang();
  const [direction, setDirection] = useState<Direction>("to");
  const [text, setText] = useState("");
  const [lang, setLang] = useState<Lang>("akk");
  // Read each sign by its neighbours (the context model, loaded when cuneiform is first read), or alone.
  const [byContext, setByContext] = useState(true);
  const [model, setModel] = useState<ContextModel | null>(null);
  const [hand, setHand] = useState<Hand>("site");
  const [data, setData] = useState<CuneifyData | null>(null);
  const [hands, setHands] = useState<Record<string, Array<[number, number]>> | null>(null);
  const [failed, setFailed] = useState(false);
  // Choices made in the table, by the sign's place (line.word.sign): an option's index.
  const [choices, setChoices] = useState<Record<string, number>>({});
  // Cuneiform made here, with the readings it was made from, so turning it around reads it so.
  const [made, setMade] = useState<{ cuneiform: string; readings: string[][][] } | null>(null);
  const [drawer, setDrawer] = useState<number | null>(null);
  const closeDrawer = useCallback(() => setDrawer(null), []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("dir") === "from") setDirection("from");
    if (params.get("lang") === "sux") setLang("sux");
    const startHand = params.get("hand");
    if (startHand && (HANDS as readonly string[]).includes(startHand)) setHand(startHand as Hand);
    if (params.get("text")) setText(params.get("text")!);
    Promise.all([loadCuneify(), loadHands()])
      .then(([loaded, coverage]) => {
        setData(loaded);
        setHands(coverage);
      })
      .catch(() => setFailed(true));
  }, []);

  // The address follows the text and settings, a moment after typing stops.
  useEffect(() => {
    const timer = setTimeout(() => {
      const params = new URLSearchParams();
      if (text) params.set("text", text);
      if (direction === "from") params.set("dir", "from");
      if (lang === "sux") params.set("lang", "sux");
      if (hand !== "site") params.set("hand", hand);
      const query = params.toString();
      window.history.replaceState(null, "", query ? `/lipi/cuneiform?${query}` : "/lipi/cuneiform");
    }, 400);
    return () => clearTimeout(timer);
  }, [text, direction, lang, hand]);

  const shown = text.length > LIMIT ? text.slice(0, LIMIT) : text;
  const forward = useMemo(() => (data && direction === "to" ? toCuneiform(data, shown) : null), [data, direction, shown]);
  useEffect(() => {
    if (direction === "from" && byContext && !model) loadContext().then(setModel).catch(() => setByContext(false));
  }, [direction, byContext, model]);
  const contextual = byContext && model ? model : null;
  const reverse = useMemo(() => (data && direction === "from" ? fromCuneiform(data, shown, lang, contextual) : null), [data, direction, shown, lang, contextual]);

  const key = (line: number, word: number, sign: number) => `${line}.${word}.${sign}`;
  const pick = (place: string, index: number) => setChoices((before) => ({ ...before, [place]: index }));
  const change = (next: string) => {
    setText(next);
    setChoices({});
  };

  // The forward result with the reader's choices of sign.
  const chosenForward: ForwardLine[] | null = forward
    ? forward.map((words, l) => words.map((word, w) => word.map((each, s) => {
        const choice = choices[key(l, w, s)];
        return choice !== undefined && each.options[choice] ? { ...each, sign: each.options[choice] } : each;
      })))
    : null;

  // The reverse result: the reader's choices, or the readings the cuneiform was made from, or the likeliest. A
  // reading of several signs together covers the signs after its first, which then have none of their own.
  const fromMade = Boolean(made && reverse && shown === made.cuneiform);
  const resolveWord = (word: ReverseSign[], l: number, w: number): Resolved[] => {
    const out: Resolved[] = [];
    const madeHere = fromMade ? made?.readings[l]?.[w] : undefined;
    for (let i = 0; i < word.length; ) {
      const sign = word[i];
      const choice = choices[key(l, w, i)];
      const option = choice !== undefined ? sign.options[choice] : undefined;
      let reading: string;
      let length = 1;
      if (option) [reading, length] = [option.reading, option.length ?? 1];
      else if (madeHere?.[i]) {
        reading = madeHere[i];
        while (i + length < word.length && madeHere[i + length] === "") length++;
      } else if (sign.covered) [reading, length] = [sign.options[0]?.reading ?? sign.name, sign.options[0]?.length ?? 1];
      else [reading, length] = [sign.reading, sign.length ?? 1];
      length = Math.max(1, Math.min(length, word.length - i));
      out[i] = { reading, length, covered: false };
      for (let k = 1; k < length; k++) out[i + k] = { reading: "", length: 0, covered: true };
      i += length;
    }
    return out;
  };
  const resolved = reverse ? reverse.map((words, l) => words.map((word, w) => resolveWord(word, l, w))) : null;

  const turnAround = () => {
    if (direction === "to" && chosenForward) {
      const cuneiform = cuneiformText(chosenForward);
      // Each sign of the result with the reading it was made from (a number's or compound's signs, the first one).
      // A word that comes out as nothing (every reading unknown) isn't a word of the cuneiform: left out, so the
      // readings stay beside their signs.
      const readings = chosenForward.map((words) =>
        words
          .filter((word) => word.some((each) => each.sign || each.status === "gap"))
          .map((word) => word.flatMap((each) => (each.sign ? [...each.sign].map((_, at) => (at === 0 ? (each.determinative ? `{${each.reading}}` : each.reading.replace(/[[\]]/g, "")) : "")) : [])))
      );
      setMade({ cuneiform, readings });
      setText(cuneiform);
      setDirection("from");
    } else if (reverse) {
      setText(transliterationOf(resolved!));
      setDirection("to");
    }
    setChoices({});
  };

  // The hand's font: its own file, loaded when picked, then the site's cuneiform font.
  const handFamily = hand === "site" ? XSUX.fontFamily : `"Cuneify ${hand}", ${XSUX.fontFamily}`;
  const ranges = hands?.[hand];
  const number = (value: number) => (uiLang === "bn" ? toBnDigits(value) : String(value));
  const glyph = (sign: string, className = "") => (
    <span
      className={`${className} ${covers(ranges, sign) ? "" : "underline decoration-dotted decoration-1 underline-offset-4"}`}
      style={{ fontFamily: covers(ranges, sign) ? handFamily : XSUX.fontFamily }}
      title={covers(ranges, sign) ? undefined : t(UL.cuneify.not_in_hand)}
    >
      {sign}
    </span>
  );

  return (
    <div>
      <link rel="stylesheet" href={XSUX.stylesheet} precedence="default" />
      {hand !== "site" && <style>{`@font-face{font-family:"Cuneify ${hand}";src:url(/fonts/cuneiform/${hand}.woff2) format("woff2");font-display:swap}`}</style>}

      <div className="flex flex-col gap-3">
        <Choice
          label={UL.cuneify.direction}
          value={direction}
          onPick={(next) => {
            setDirection(next);
            setChoices({});
          }}
          options={[
            { id: "to", label: UL.cuneify.to_cuneiform },
            { id: "from", label: UL.cuneify.to_transliteration },
          ]}
        />
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          {direction === "from" && (
            <Choice
              label={UL.cuneify.language}
              value={lang}
              onPick={(next) => {
                setLang(next);
                setChoices({});
              }}
              options={[
                { id: "akk", label: UL.cuneify.akk },
                { id: "sux", label: UL.cuneify.sux },
              ]}
            />
          )}
          {direction === "from" && (
            <Choice
              label={UL.cuneify.method}
              value={byContext ? "context" : "alone"}
              onPick={(next) => {
                setByContext(next === "context");
                setChoices({});
              }}
              options={[
                { id: "context", label: UL.cuneify.by_context },
                { id: "alone", label: UL.cuneify.by_count },
              ]}
            />
          )}
          {HANDS.length > 1 && (
            <label className="flex min-w-0 items-center gap-1.5 text-sm">
              <span className="text-muted" title={UL.cuneify.hand.about.en}>
                <L of={UL.cuneify.hand} />
              </span>
              <select
                className="h-8 min-w-0 max-w-full border border-stone-300 bg-[var(--color-ground)] px-1.5 text-sm focus:border-accent dark:border-stone-700"
                value={hand}
                onChange={(event) => setHand(event.target.value as Hand)}
              >
                {HANDS.map((each) => (
                  <option key={each} value={each}>
                    {t(HAND_LABELS[each])}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      <label className="mt-4 block">
        <span className="mb-1 block text-xs text-muted">
          <L of={direction === "to" ? UL.cuneify.input_transliteration : UL.cuneify.input_cuneiform} />
        </span>
        <textarea
          value={text}
          onChange={(event) => change(event.target.value)}
          rows={3}
          placeholder={t(direction === "to" ? UL.cuneify.placeholder_transliteration : UL.cuneify.placeholder_cuneiform)}
          className="w-full border border-stone-300 bg-transparent px-3 py-2 text-lg outline-none focus:border-accent dark:border-stone-700"
          style={direction === "from" ? { fontFamily: handFamily } : undefined}
        />
      </label>
      {direction === "to" && (
        <p className="mt-1 text-xs text-muted">
          <L of={UL.cuneify.syntax} />
        </p>
      )}
      {text.length > LIMIT && (
        <p className="mt-2 text-sm text-muted">
          <L of={UL.cuneify.too_long} values={{ n: number(LIMIT) }} />
        </p>
      )}

      {failed && (
        <p className="mt-4 text-sm text-accent">
          <L of={UL.page.load_failed} />
        </p>
      )}
      {!data && !failed && text && (
        <p className="mt-4 text-sm text-muted">
          <L of={UL.page.loading} />
        </p>
      )}

      {!text && (
        <p className="mt-4 text-sm text-muted">
          <L of={direction === "to" ? UL.cuneify.empty_transliteration : UL.cuneify.empty_cuneiform} />
        </p>
      )}

      {text && chosenForward && data && (
        <ForwardResult lines={chosenForward} data={data} glyph={glyph} choices={choices} place={key} pick={pick} onSign={setDrawer} onTurn={turnAround} />
      )}
      {text && reverse && data && (
        <ReverseResult lines={reverse} contextual={Boolean(contextual)} resolved={resolved!} fromMade={fromMade} glyph={glyph} place={key} pick={pick} number={number} onSign={setDrawer} onTurn={turnAround} />
      )}

      <CharacterDrawer cp={drawer} onClose={closeDrawer} />
    </div>
  );
}

type Glyph = (sign: string, className?: string) => ReactNode;

function ResultBar({ copy, inspect, onTurn }: { copy: string; inspect?: string; onTurn: () => void }) {
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      <CopyButton text={copy} />
      {inspect && (
        <Link href={`/unicode/inspect?text=${encodeURIComponent(inspect)}`} className={BUTTON}>
          <L of={UL.cuneify.open_inspector} />
        </Link>
      )}
      <button type="button" onClick={onTurn} className={BUTTON}>
        <L of={UL.cuneify.swap} />
      </button>
    </div>
  );
}

function ForwardResult({
  lines,
  data,
  glyph,
  choices,
  place,
  pick,
  onSign,
  onTurn,
}: {
  lines: ForwardLine[];
  data: CuneifyData;
  glyph: Glyph;
  choices: Record<string, number>;
  place: (line: number, word: number, sign: number) => string;
  pick: (place: string, index: number) => void;
  onSign: (cp: number) => void;
  onTurn: () => void;
}) {
  const cuneiform = cuneiformText(lines);
  const anyLost = lines.some((words) => words.some((word) => word.some((each) => each.lost && each.sign)));
  return (
    <section className="mt-6">
      <h2 className="text-xs uppercase tracking-wide text-muted">
        <L of={UL.cuneify.result} />
      </h2>
      <div className="mt-2 space-y-2 border border-stone-200 p-3 text-3xl leading-relaxed dark:border-stone-800">
        {lines.map((words, l) => (
          <p key={l} className="flex flex-wrap gap-x-4 gap-y-1">
            {words.map((word, w) => (
              <span key={w} className="inline-flex flex-wrap items-baseline">
                {word.map((each, s) =>
                  each.sign ? (
                    <span key={s} className={each.lost ? "opacity-35" : ""}>
                      {glyph(each.sign)}
                    </span>
                  ) : each.status === "gap" ? (
                    <span key={s} className="opacity-35">
                      …
                    </span>
                  ) : (
                    <span key={s} className="mx-0.5 border border-dashed border-accent px-1 text-sm text-accent" title={each.status === "unencoded" ? UL.cuneify.unencoded.en : UL.cuneify.unknown.en}>
                      {each.reading}
                    </span>
                  )
                )}
              </span>
            ))}
          </p>
        ))}
      </div>
      {anyLost && (
        <p className="mt-1 text-xs text-muted">
          <L of={UL.cuneify.restored} />
        </p>
      )}
      <ResultBar copy={cuneiform} inspect={cuneiform} onTurn={onTurn} />

      <h2 className="mt-6 text-xs uppercase tracking-wide text-muted">
        <L of={UL.cuneify.signs} />
      </h2>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted">
            <tr>
              <th className="py-1 pr-3 font-normal">
                <L of={UL.cuneify.reading} />
              </th>
              <th className="py-1 pr-3 font-normal">
                <L of={UL.cuneify.sign} />
              </th>
              <th className="py-1 pr-3 font-normal">
                <L of={UL.cuneify.name} />
              </th>
              <th className="py-1 font-normal">
                <L of={UL.cuneify.others} />
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.flatMap((words, l) =>
              words.flatMap((word, w) =>
                word.map((each, s) => {
                  const here = place(l, w, s);
                  return (
                    <tr key={here} className="border-t border-stone-200 align-baseline dark:border-stone-800">
                      <td className="py-1.5 pr-3 font-mono">{each.determinative ? <sup>{each.reading}</sup> : each.reading}</td>
                      <td className="py-1.5 pr-3">
                        {each.sign ? (
                          <button type="button" onClick={() => onSign(each.sign.codePointAt(0)!)} className={`text-2xl hover:text-accent ${each.lost ? "opacity-35" : ""}`}>
                            {glyph(each.sign)}
                          </button>
                        ) : (
                          <span className="text-xs text-accent" title={(each.status === "unencoded" ? UL.cuneify.unencoded : UL.cuneify.unknown).about?.en}>
                            <L of={each.status === "unencoded" ? UL.cuneify.unencoded : each.status === "gap" ? UL.cuneify.gap : UL.cuneify.unknown} />
                          </span>
                        )}
                      </td>
                      <td className="py-1.5 pr-3 font-mono text-xs">
                        {each.sign && (
                          <>
                            {nameOf(data, each.sign)}
                            <span className="ml-2 text-muted">{[...each.sign].map((char) => formatCodePoint(char.codePointAt(0)!)).join(" ")}</span>
                          </>
                        )}
                      </td>
                      <td className="py-1.5">
                        <div className="flex flex-wrap gap-1">
                          {each.options.length > 1 &&
                            each.options.map((option, index) => {
                              const on = (choices[here] ?? 0) === index;
                              return (
                                <button
                                  key={index}
                                  type="button"
                                  onClick={() => pick(here, index)}
                                  title={nameOf(data, option)}
                                  className={`inline-flex h-8 items-center border px-1.5 text-xl ${on ? "border-accent bg-accent text-ground" : "border-stone-300 hover:border-accent dark:border-stone-700"}`}
                                >
                                  {glyph(option)}
                                </button>
                              );
                            })}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** How many of a sign's readings show before "more". */
const FIRST = 8;

/**
 * A transliteration as it's printed: a determinative raised against its word, without the braces it's typed and
 * copied in ({d}a-nu-um: ᵈa-nu-um).
 */
function Printed({ text }: { text: string }) {
  return <>{text.split(/(\{[^{}]*\})/).map((part, at) => (/^\{.*\}$/.test(part) ? <sup key={at}>{part.slice(1, -1)}</sup> : part))}</>;
}

/** A sign's reading as shown: its own, or, covered by the reading of a sign before it, none. */
type Resolved = { reading: string; length: number; covered: boolean };

/** Readings as transliteration: each word's readings, a reading of several signs once. */
const transliterationOf = (lines: Resolved[][][]) =>
  lines.map((words) => words.map((word) => wordText(word.filter((each) => !each.covered).map((each) => each.reading))).join(" ")).join("\n");

function ReverseResult({
  lines,
  contextual,
  resolved,
  fromMade,
  glyph,
  place,
  pick,
  number,
  onSign,
  onTurn,
}: {
  lines: ReverseSign[][][];
  contextual: boolean;
  resolved: Resolved[][][];
  fromMade: boolean;
  glyph: Glyph;
  place: (line: number, word: number, sign: number) => string;
  pick: (place: string, index: number) => void;
  number: (value: number) => string;
  onSign: (cp: number) => void;
  onTurn: () => void;
}) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const transliteration = transliterationOf(resolved);
  const names = lines.map((words) => words.map((word) => word.map((sign) => sign.name).join("-")).join(" ")).join("\n");
  return (
    <section className="mt-6">
      <h2 className="text-xs uppercase tracking-wide text-muted">
        <L of={UL.cuneify.result} />
      </h2>
      <div className="mt-2 border border-stone-200 p-3 dark:border-stone-800">
        <p className="whitespace-pre-wrap text-xl">
          <Printed text={transliteration} />
        </p>
        {fromMade && (
          <p className="mt-1 text-xs text-muted">
            <L of={UL.cuneify.from_forward} />
          </p>
        )}
        <p className="mt-3 text-xs text-muted" title={UL.cuneify.sign_names.about.en}>
          <L of={UL.cuneify.sign_names} />
        </p>
        <p className="whitespace-pre-wrap font-mono text-sm">{names}</p>
      </div>
      <ResultBar copy={transliteration} onTurn={onTurn} />

      <h2 className="mt-6 text-xs uppercase tracking-wide text-muted">
        <L of={UL.cuneify.signs} />
      </h2>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted">
            <tr>
              <th className="py-1 pr-3 font-normal">
                <L of={UL.cuneify.sign} />
              </th>
              <th className="py-1 pr-3 font-normal">
                <L of={UL.cuneify.name} />
              </th>
              <th className="py-1 pr-3 font-normal">
                <L of={UL.cuneify.reading} />
              </th>
              <th className="py-1 font-normal">
                <L of={UL.cuneify.others} />
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.flatMap((words, l) =>
              words.flatMap((word, w) =>
                word.map((sign, s) => {
                  const here = place(l, w, s);
                  const current = resolved[l][w][s];
                  const all = open[here] ? sign.options : sign.options.slice(0, FIRST);
                  if (current.covered)
                    return (
                      <tr key={here} className="border-t border-stone-200 align-baseline dark:border-stone-800">
                        <td className="py-1.5 pr-3">
                          <button type="button" onClick={() => onSign(sign.sign.codePointAt(0)!)} className="text-2xl hover:text-accent">
                            {glyph(sign.sign)}
                          </button>
                        </td>
                        <td className="py-1.5 pr-3 font-mono text-xs">
                          {sign.name}
                          <span className="ml-2 text-muted">{formatCodePoint(sign.sign.codePointAt(0)!)}</span>
                        </td>
                        <td colSpan={2} className="py-1.5 text-xs text-muted">
                          ↑ <L of={UL.cuneify.part_of_above} />
                        </td>
                      </tr>
                    );
                  return (
                    <tr key={here} className="border-t border-stone-200 align-baseline dark:border-stone-800">
                      <td className="py-1.5 pr-3">
                        <button type="button" onClick={() => onSign(sign.sign.codePointAt(0)!)} className="text-2xl hover:text-accent">
                          {glyph(sign.sign)}
                        </button>
                      </td>
                      <td className="py-1.5 pr-3 font-mono text-xs">
                        {sign.name}
                        <span className="ml-2 text-muted">{formatCodePoint(sign.sign.codePointAt(0)!)}</span>
                      </td>
                      <td className="py-1.5 pr-3 font-mono">
                        <Printed text={current.reading} />
                        {current.length > 1 && (
                          <span className="ml-2 font-sans text-xs text-muted">
                            <L of={UL.cuneify.together} values={{ n: number(current.length) }} />
                          </span>
                        )}
                        {sign.rule && current.reading === sign.reading && current.length === (sign.length ?? 1) && (
                          <span className="ml-2 font-sans text-xs text-muted" title={sign.rule === "determinative" ? UL.cuneify.determinative.about.en : undefined}>
                            <L of={sign.rule === "determinative" ? UL.cuneify.determinative : sign.rule === "number" ? UL.cuneify.number : UL.cuneify.context} />
                          </span>
                        )}
                      </td>
                      <td className="py-1.5">
                        <div className="flex flex-wrap gap-1">
                          {all.map((option, index) => {
                            const on = option.reading === current.reading && (option.length ?? 1) === current.length;
                            return (
                              <button
                                key={index}
                                type="button"
                                onClick={() => pick(here, index)}
                                title={option.count ? (option.probability !== undefined ? String(option.count) : undefined) : UL.cuneify.list_only.en}
                                className={`inline-flex h-7 items-center gap-1 border px-1.5 font-mono text-xs ${on ? "border-accent bg-accent text-ground" : "border-stone-300 hover:border-accent hover:text-accent dark:border-stone-700"}`}
                              >
                                <Printed text={option.reading} />
                                {option.length && <span className={`font-sans ${on ? "" : "text-muted"}`}>(<L of={UL.cuneify.together} values={{ n: number(option.length) }} />)</span>}
                                {option.probability !== undefined ? (
                                  option.probability >= 0.01 && <span className={`font-sans ${on ? "" : "text-muted"}`}>{number(Math.round(option.probability * 100))}%</span>
                                ) : (
                                  option.count > 0 && <span className={`font-sans ${on ? "" : "text-muted"}`}>{number(option.count)}</span>
                                )}
                              </button>
                            );
                          })}
                          {!open[here] && sign.options.length > FIRST && (
                            <button type="button" onClick={() => setOpen((before) => ({ ...before, [here]: true }))} className="h-7 px-1.5 text-xs text-muted hover:text-accent">
                              <L of={UL.cuneify.more} values={{ n: number(sign.options.length - FIRST) }} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">
        <L of={contextual ? UL.cuneify.percent_note : UL.cuneify.counts_note} />
      </p>
    </section>
  );
}
