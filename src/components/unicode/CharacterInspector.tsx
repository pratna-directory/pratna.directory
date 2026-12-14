"use client";

import { Fragment, useState } from "react";
import { Check, Copy } from "lucide-react";
import T from "@/components/i18n/T";
import Glyph from "./Glyph";
import {
  blockOf,
  cellText,
  characterName,
  encodings,
  formatCodePoint,
  isNoncharacter,
  planeOf,
  reservedRangeOf,
} from "@/lib/unicode/codepoint";
import { siteScript } from "@/lib/unicode/fonts";
import type { CharRecord, UnicodeMeta } from "@/lib/unicode/types";
import { isHan } from "@/lib/unicode/cjk";
import { UL, type Label } from "@/lib/unicode/labels";
import { Card, Row } from "./InspectorParts";
import L from "./L";
import LearnerCards, { type StudyLinks } from "./LearnerCards";
import CuneiformCard, { isCuneiform } from "./CuneiformCard";

const long = (meta: UnicodeMeta, property: string, value: string | number | undefined) =>
  value === undefined ? "" : (meta.aliases[property]?.[String(value)] ?? String(value)).replace(/_/g, " ");

/** Code points written as hex in the data ("0915 093C", "U+4E18<kMatthews"), as links. */
function CodePointLinks({ text, onGo }: { text: string; onGo: (cp: number) => void }) {
  const found = [...text.matchAll(/(?:U\+)?\b([0-9A-F]{4,6})\b/g)].map((match) => parseInt(match[1], 16));
  if (found.length === 0) return <>{text}</>;
  const prefix = text.match(/^<[^>]+>/)?.[0];
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      {prefix && <span className="text-muted">{prefix}</span>}
      {found.map((cp, index) => (
        <button key={index} type="button" onClick={() => onGo(cp)} className="inline-flex items-baseline gap-1 hover:text-accent">
          <span className="text-base">{String.fromCodePoint(cp)}</span>
          <span className="font-mono text-xs underline decoration-1 underline-offset-2">{formatCodePoint(cp)}</span>
        </button>
      ))}
    </span>
  );
}

function CopyValue({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className="text-muted">–</span>;
  return (
    <button
      type="button"
      title="Copy"
      onClick={() => {
        navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        });
      }}
      className="group inline-flex items-center gap-1.5 font-mono text-xs hover:text-accent"
    >
      <span className="break-all">{value}</span>
      {copied ? <Check className="h-3.5 w-3.5 shrink-0 text-accent" /> : <Copy className="h-3.5 w-3.5 shrink-0 opacity-40 group-hover:opacity-100" />}
    </button>
  );
}

/** Copies the character itself, ready to paste, invisible ones included. */
function CopyCharacter({ cp }: { cp: number }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(String.fromCodePoint(cp)).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        });
      }}
      className="mt-2 inline-flex h-7 items-center gap-1.5 border border-stone-300 px-2 text-xs hover:border-accent hover:text-accent dark:border-stone-700"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-accent" /> : <Copy className="h-3.5 w-3.5" />}
      <L of={copied ? UL.page.copied : UL.page.copy} />
    </button>
  );
}

/** A cross reference from the names list, such as "(copyleft symbol - 1F12F)", with its character linked. */
function CrossReference({ text, onGo }: { text: string; onGo: (cp: number) => void }) {
  const match = text.match(/^\(?(.*?)\s*-\s*([0-9A-F]{4,6})\)?$/);
  if (!match) return <>{text}</>;
  const cp = parseInt(match[2], 16);
  return (
    <button type="button" onClick={() => onGo(cp)} className="inline-flex items-baseline gap-2 text-left hover:text-accent">
      <span className="text-base">{String.fromCodePoint(cp)}</span>
      <span className="font-mono text-xs">{formatCodePoint(cp)}</span>
      {match[1] && <span className="text-xs text-muted">{match[1]}</span>}
    </button>
  );
}

type UnihanKey = keyof NonNullable<CharRecord["uh"]>;
/** The Unihan fields shown, in order, each named in data/unicode-labels.json under "unihan". */
const UNIHAN_ROWS: UnihanKey[] = ["d", "m", "c", "ja_on", "ja_kun", "ja_kana", "ko_hangul", "vi", "tang", "s", "cj", "fc", "gr"];
const UNIHAN_VARIANTS: UnihanKey[] = ["sim", "trad", "sem", "zvar"];
const unihanLabel = (key: UnihanKey) => (UL.unihan as Record<string, Label>)[key];

/** Everything known about one code point, as the Unicode Character Database and its companions give it. */
export default function CharacterInspector({
  meta,
  cp,
  record,
  loading,
  onGo,
  study,
}: {
  meta: UnicodeMeta;
  cp: number;
  record: CharRecord | undefined;
  loading: boolean;
  onGo: (cp: number) => void;
  /** Set on the study page, whose links stay on the page. */
  study?: StudyLinks;
}) {
  const block = blockOf(cp, meta);
  const plane = planeOf(cp);
  const reserved = reservedRangeOf(cp, meta.reservedRanges);
  const name = characterName(cp, record, meta.namedRanges);
  const assigned = Boolean(record) || Boolean(reserved);
  const code = encodings(cp, meta.entities[String(cp)]);
  const glyph = record ? cellText(cp, record) : null;
  const status = reserved
    ? { bn: reserved.gc === "Co" ? UL.status.private_use.bn : UL.status.surrogate.bn, en: reserved.label }
    : isNoncharacter(cp)
      ? UL.status.noncharacter
      : !record && !loading
        ? UL.status.unassigned
        : null;

  return (
    <div className="text-sm">
      <div className="flex items-start gap-4">
        <div
          className={`flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden border border-stone-300 dark:border-stone-700 ${
            glyph?.stand_in ? "font-mono text-lg text-muted" : ""
          }`}
        >
          {glyph &&
            (glyph.stand_in ? (
              glyph.text
            ) : (
              <Glyph text={glyph.text} script={siteScript(record?.s)} size="5xl" />
            ))}
        </div>
        <div className="min-w-0">
          <p className="font-mono text-base text-accent">{formatCodePoint(cp)}</p>
          <p className="mt-0.5 break-words font-mono text-xs uppercase">{name || (status && <T bn={status.bn} en={status.en} />)}</p>
          {record?.a && (
            <p className="mt-1 text-xs text-muted">
              <L of={UL.map.added_in_version} values={{ version: record.a }} />
            </p>
          )}
          {assigned && !reserved && <CopyCharacter cp={cp} />}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <Row of={UL.properties.decimal}>
          <span className="font-mono">{cp}</span>
        </Row>
        <Row of={UL.properties.block}>
          {block ? (
            <>
              {block.name}{" "}
              <span className="font-mono text-xs text-muted">
                {formatCodePoint(block.start)}–{formatCodePoint(block.end)}
              </span>
            </>
          ) : (
            <span className="text-muted">
              <L of={UL.map.no_block} />
            </span>
          )}
        </Row>
        <Row of={UL.properties.plane}>
          {plane.id} · {plane.name}
        </Row>
        {record && (
          <>
            {record.s && (
              <Row of={UL.properties.script}>
                {long(meta, "sc", record.s)} <span className="font-mono text-xs text-muted">{record.s}</span>
              </Row>
            )}
            <Row of={UL.properties.category}>
              {long(meta, "gc", record.g)} <span className="font-mono text-xs text-muted">{record.g}</span>
            </Row>
            <Row of={UL.properties.bidi}>
              {long(meta, "bc", record.b)} <span className="font-mono text-xs text-muted">{record.b}</span>
            </Row>
            {record.c !== undefined && (
              <Row of={UL.properties.combining}>
                {record.c} · {long(meta, "ccc", record.c)}
              </Row>
            )}
            {record.e && (
              <Row of={UL.properties.width}>
                {long(meta, "ea", record.e)}
              </Row>
            )}
            {record.lb && (
              <Row of={UL.properties.line_break}>
                {long(meta, "lb", record.lb)} <span className="font-mono text-xs text-muted">{record.lb}</span>
              </Row>
            )}
            {(record.is || record.ip) && (
              <Row of={UL.properties.indic}>
                {[record.is && long(meta, "InSC", record.is), record.ip && long(meta, "InPC", record.ip)].filter(Boolean).join(" · ")}
              </Row>
            )}
            {record.jt && (
              <Row of={UL.properties.arabic_joining}>
                {long(meta, "jt", record.jt)}
                {record.jg && record.jg !== "No_Joining_Group" && ` · ${long(meta, "jg", record.jg)}`}
              </Row>
            )}
            {record.m && (
              <Row of={UL.properties.mirrored}>
                <L of={UL.properties.yes} />
                {record.mg && (
                  <>
                    {" · "}
                    <CodePointLinks text={record.mg} onGo={onGo} />
                  </>
                )}
              </Row>
            )}
            {record.d && (
              <Row of={UL.properties.decomposition}>
                <CodePointLinks text={record.d} onGo={onGo} />
              </Row>
            )}
            {record.v && (
              <Row of={UL.properties.numeric}>
                <span className="font-mono">{record.v}</span>
              </Row>
            )}
            {(record.u || record.l || record.t) && (
              <Row of={UL.properties.case}>
                <span className="inline-flex flex-wrap gap-x-3">
                  {(
                    [
                      [record.u, UL.properties.upper],
                      [record.l, UL.properties.lower],
                      [record.t, UL.properties.titlecase],
                    ] as const
                  ).map(([value, label]) =>
                    value ? (
                      <span key={label.en} className="inline-flex items-baseline gap-1">
                        <span className="text-xs text-muted">
                          <L of={label} />
                        </span>
                        <CodePointLinks text={value} onGo={onGo} />
                      </span>
                    ) : null
                  )}
                </span>
              </Row>
            )}
            {record.al && (
              <Row of={UL.properties.aliases}>
                <span className="font-mono text-xs uppercase">
                  {record.al.map(([alias, type]) => `${alias} (${type})`).join(" · ")}
                </span>
              </Row>
            )}
            <Row of={UL.properties.identifiers}>
              <L of={record.id ? UL.properties.allowed : UL.properties.restricted} />
            </Row>
          </>
        )}
      </dl>

      {record?.nl && (
        <Card of={UL.cards.notes}>
          <ul className="space-y-1">
            {record.nl.a?.map((alias, index) => (
              <li key={`a${index}`}>= {alias}</li>
            ))}
            {record.nl.n?.map((note, index) => (
              <li key={`n${index}`} className="text-stone-600 dark:text-stone-400">
                • {note}
              </li>
            ))}
            {record.nl.x?.map((reference, index) => (
              <li key={`x${index}`}>
                → <CrossReference text={reference} onGo={onGo} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {record?.cf && (
        <Card of={UL.cards.confusables}>
          <CodePointLinks text={record.cf[0]} onGo={onGo} />
        </Card>
      )}

      {record?.km && (
        <Card of={UL.cards.unikemet}>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            {record.km.g && (
              <Row of={UL.unikemet.gardiner}>
                <span className="font-mono">{record.km.g}</span>
              </Row>
            )}
            {record.km.desc && (
              <Row of={UL.unikemet.description}>
                {record.km.desc}
              </Row>
            )}
            {record.km.func && (
              <Row of={UL.unikemet.function}>
                {record.km.func}
              </Row>
            )}
          </dl>
        </Card>
      )}

      {record?.em && (
        <Card of={UL.cards.emoji}>
          <p>
            {record.em[0]} · {record.em[1].replace(/-/g, " ")} <span className="text-xs text-muted">({record.em[2]})</span>
          </p>
        </Card>
      )}

      {record && isHan(cp) && <LearnerCards cp={cp} rs={record.uh?.rs} onGo={onGo} study={study} />}

      {record && isCuneiform(cp) && <CuneiformCard cp={cp} />}

      {record?.uh && (
        <Card of={UL.cards.unihan}>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            {record.uh.rs && (
              <Row of={UL.unihan.rs}>
                <span className="font-mono">{record.uh.rs}</span>
              </Row>
            )}
            {UNIHAN_ROWS.map((key) =>
              record.uh?.[key] ? (
                <Row key={key} of={unihanLabel(key)}>
                  {record.uh[key]}
                </Row>
              ) : null
            )}
            {UNIHAN_VARIANTS.map((key) =>
              record.uh?.[key] ? (
                <Row key={key} of={unihanLabel(key)}>
                  <CodePointLinks text={record.uh[key]!} onGo={onGo} />
                </Row>
              ) : null
            )}
          </dl>
        </Card>
      )}

      {assigned && (
        <Card of={UL.cards.encodings}>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            {(
              [
                ["UTF-8", code.utf8],
                ["UTF-16", code.utf16],
                ["UTF-32", code.utf32],
                ["HTML", code.htmlDecimal],
                ["HTML hex", code.htmlHex],
                ["HTML entity", code.htmlEntity],
                ["CSS", code.css],
                ["JavaScript", code.javascript],
                ["Python", code.python],
                ["URL", code.url],
              ] as const
            ).map(([label, value]) => (
              <Fragment key={label}>
                <dt className="text-muted">{label}</dt>
                <dd>
                  <CopyValue value={value} />
                </dd>
              </Fragment>
            ))}
          </dl>
        </Card>
      )}
    </div>
  );
}
