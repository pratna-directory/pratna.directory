"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ScriptText from "@/components/typography/ScriptText";
import type { ISO15924ScriptCode } from "@/types/pratnakosha";
import { toBnDigits } from "@/lib/format";
import { recordIn } from "@/lib/unicode/codepoint";
import { siteScript } from "@/lib/unicode/fonts";
import { graphemesOf, isInvisible, textStats } from "@/lib/unicode/inspect";
import { UL, type Label } from "@/lib/unicode/labels";
import { loadMeta, loadPage } from "@/lib/unicode/load";
import type { UnicodeMeta, UnicodePage } from "@/lib/unicode/types";
import { useLang } from "@/components/i18n/LanguageProvider";
import CharacterChip from "./CharacterChip";
import CharacterDrawer from "./CharacterDrawer";
import L, { useSay } from "./L";

/** More code points than this and the page shows only the first ones: each is a card, and each card a lookup. */
const LIMIT = 500;

/**
 * Any text, taken apart: its graphemes, the code points in each, hidden ones included, and counts. A character
 * opens in a drawer from the bottom of the screen. The address keeps the text (?text=…), so it can be shared.
 */
export default function TextInspector() {
  const t = useSay();
  const { lang } = useLang();
  const [text, setText] = useState("");
  const [meta, setMeta] = useState<UnicodeMeta | null>(null);
  const [pages, setPages] = useState<Map<number, UnicodePage | undefined>>(new Map());
  const [drawer, setDrawer] = useState<number | null>(null);
  const closeDrawer = useCallback(() => setDrawer(null), []);

  useEffect(() => {
    const start = new URLSearchParams(window.location.search).get("text");
    if (start) setText(start);
    loadMeta().then(setMeta).catch(() => {});
  }, []);

  // The address follows the text, a moment after typing stops.
  useEffect(() => {
    const timer = setTimeout(() => {
      const address = text ? `/unicode/inspect?text=${encodeURIComponent(text)}` : "/unicode/inspect";
      window.history.replaceState(null, "", address);
    }, 400);
    return () => clearTimeout(timer);
  }, [text]);

  const { graphemes, truncated } = useMemo(() => graphemesOf(text, LIMIT), [text]);
  const stats = useMemo(() => textStats(text), [text]);

  // The pages of 256 code points the text needs, each fetched once.
  useEffect(() => {
    if (!meta) return;
    const wanted = [...new Set(graphemes.flatMap((grapheme) => grapheme.cps).map((cp) => cp >> 8))].filter((page) => !pages.has(page));
    if (wanted.length === 0) return;
    let current = true;
    Promise.all(wanted.map((page) => loadPage(meta, page << 8).catch(() => undefined))).then((loaded) => {
      if (!current) return;
      setPages((before) => {
        const next = new Map(before);
        wanted.forEach((page, index) => next.set(page, loaded[index]));
        return next;
      });
    });
    return () => {
      current = false;
    };
  }, [meta, graphemes, pages]);

  const record = (cp: number) => recordIn(pages.get(cp >> 8), cp);
  const scripts = [...new Set(graphemes.flatMap((grapheme) => grapheme.cps).map((cp) => record(cp)?.s).filter((code): code is string => Boolean(code) && code !== "Zyyy" && code !== "Zinh"))];
  const scriptName = (code: string) => (meta?.aliases.sc?.[code] ?? code).replace(/_/g, " ");
  const number = (value: number) => (lang === "bn" ? toBnDigits(value) : String(value));

  const stat = (label: Label, value: string | number) => (
    <div className="flex items-baseline gap-1.5" title={label.about ? (lang === "bn" ? label.about.bn : label.about.en) : undefined}>
      <dt className="text-muted">
        <L of={label} />
      </dt>
      <dd className="font-mono">{typeof value === "number" ? number(value) : value}</dd>
    </div>
  );

  return (
    <div>
      <label className="block">
        <span className="mb-1 block text-xs text-muted">
          <L of={UL.inspect.input} />
        </span>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={3}
          dir="auto"
          placeholder={t(UL.inspect.placeholder)}
          className="w-full border border-stone-300 bg-transparent px-3 py-2 font-bengali text-lg outline-none focus:border-accent dark:border-stone-700"
        />
      </label>

      {text ? (
        <>
          <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {stat(UL.inspect.code_points, stats.codePoints)}
            {stat(UL.inspect.graphemes, stats.graphemes)}
            {stat(UL.inspect.utf8, stats.utf8Bytes)}
            {stat(UL.inspect.utf16, stats.utf16Units)}
            <div className="flex items-baseline gap-1.5" title={lang === "bn" ? UL.inspect.not_nfc.about.bn : UL.inspect.not_nfc.about.en}>
              <dd className={stats.nfc ? "text-muted" : "text-accent"}>
                <L of={stats.nfc ? UL.inspect.nfc : UL.inspect.not_nfc} />
              </dd>
            </div>
            {scripts.length > 0 && stat(UL.inspect.scripts, scripts.map(scriptName).join(", "))}
          </dl>

          <ol className="mt-4 flex flex-wrap gap-3">
            {graphemes.map((grapheme, index) => {
              const script = siteScript(record(grapheme.cps[0])?.s);
              return (
                <li key={index} className="border border-stone-200 p-1.5 dark:border-stone-800">
                  <div className="mb-1 flex h-9 items-center justify-center">
                    {grapheme.cps.every((cp) => isInvisible(cp, record(cp)?.g)) ? (
                      <span className="text-xs text-muted">
                        <L of={UL.inspect.invisible} />
                      </span>
                    ) : (
                      <ScriptText text={grapheme.text} script={script as ISO15924ScriptCode | undefined} size="xl" />
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {grapheme.cps.map((cp, position) => (
                      <CharacterChip
                        key={position}
                        cp={cp}
                        record={record(cp)}
                        meta={meta}
                        script={script}
                        invisible={isInvisible(cp, record(cp)?.g)}
                        selected={cp === drawer}
                        onSelect={setDrawer}
                      />
                    ))}
                  </div>
                </li>
              );
            })}
          </ol>
          {truncated && (
            <p className="mt-3 text-sm text-muted">
              <L of={UL.inspect.too_long} values={{ n: number(LIMIT) }} />
            </p>
          )}
          <p className="mt-3 text-xs text-muted">
            <span className="mr-1 inline-block h-3 w-5 border border-dashed border-stone-400 align-middle dark:border-stone-600" />
            <L of={UL.inspect.invisible} />: {lang === "bn" ? UL.inspect.invisible.about.bn : UL.inspect.invisible.about.en}
          </p>
        </>
      ) : (
        <p className="mt-4 text-sm text-muted">
          <L of={UL.inspect.empty} />
        </p>
      )}

      <CharacterDrawer cp={drawer} onClose={closeDrawer} />
    </div>
  );
}
