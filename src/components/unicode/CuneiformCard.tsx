"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLang } from "@/components/i18n/LanguageProvider";
import { toBnDigits } from "@/lib/format";
import { nameOf, readingsOf, type CuneifyData } from "@/lib/cuneiform/cuneify";
import { UL } from "@/lib/unicode/labels";
import { loadCuneify } from "@/lib/unicode/load";
import { Card, Row } from "./InspectorParts";
import L from "./L";

/** Readings shown of each language's before the list's. */
const FIRST = 12;

/** Whether a code point is in the cuneiform blocks (U+12000–U+1254F). */
export const isCuneiform = (cp: number) => cp >= 0x12000 && cp <= 0x1254f;

/**
 * A cuneiform sign's readings in the inspector: its name, how often Oracc's Akkadian texts and ETCSL's Sumerian
 * ones read it each way, and its other readings in the sign list; and a link to the Cuneify page with it.
 */
export default function CuneiformCard({ cp }: { cp: number }) {
  const { lang } = useLang();
  const [data, setData] = useState<CuneifyData | null>(null);
  useEffect(() => {
    loadCuneify().then(setData).catch(() => {});
  }, []);
  if (!data) return null;
  const sign = String.fromCodePoint(cp);
  const number = (value: number) => (lang === "bn" ? toBnDigits(value) : String(value));
  const counted = (which: "akk" | "sux") => (data[which][sign] ?? []).slice(0, FIRST);
  const known = new Set([...(data.akk[sign] ?? []), ...(data.sux[sign] ?? [])].map(([reading]) => reading));
  const listed = readingsOf(data, sign, "akk")
    .filter((option) => !known.has(option.reading))
    .map((option) => option.reading);
  const counts = (rows: Array<[string, number]>) => (
    <span className="flex flex-wrap gap-x-3 gap-y-0.5">
      {rows.map(([reading, count]) => (
        <span key={reading}>
          <span className="font-mono">{reading}</span> <span className="text-xs text-muted">{number(count)}</span>
        </span>
      ))}
    </span>
  );
  return (
    <Card of={UL.cards.cuneiform}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <Row of={UL.cuneify.name}>
          <span className="font-mono">{nameOf(data, sign)}</span>
        </Row>
        {counted("akk").length > 0 && <Row of={UL.cuneify.readings_akk}>{counts(counted("akk"))}</Row>}
        {counted("sux").length > 0 && <Row of={UL.cuneify.readings_sux}>{counts(counted("sux"))}</Row>}
        {listed.length > 0 && (
          <Row of={UL.cuneify.readings_list}>
            <span className="font-mono">{listed.join(", ")}</span>
          </Row>
        )}
      </dl>
      <Link href={`/lipi/cuneiform?dir=from&text=${encodeURIComponent(sign)}`} className="mt-2 inline-block text-sm underline decoration-1 underline-offset-2 hover:text-accent">
        <L of={UL.cuneify.open_cuneify} />
      </Link>
    </Card>
  );
}
