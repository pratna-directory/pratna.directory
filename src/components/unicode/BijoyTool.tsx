"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { bijoyToUnicode, isUnicodeBengali, unicodeToBijoy } from "@/lib/bijoy/bijoy";
import { UL } from "@/lib/unicode/labels";
import { Choice, CopyButton } from "./CuneifyTool";
import L, { useSay } from "./L";

type Direction = "auto" | "to_unicode" | "to_bijoy";
type Font = "sutonny" | "plain";

const BOX = "w-full border border-stone-300 bg-transparent px-3 py-2 outline-none focus:border-accent dark:border-stone-700";

// Ananda Computers' Sutonny: MJ draws Bijoy's Latin-1 slots as Bengali, OMJ is its Unicode font, as installed on the
// reader's device.
const SUTONNY = `@font-face{font-family:"Pratna SutonnyMJ";src:local("SutonnyMJ");font-display:swap}
@font-face{font-family:"Pratna SutonnyOMJ";src:local("SutonnyOMJ");font-display:swap}`;

/** How a box's text shows: Bijoy in SutonnyMJ, Unicode in SutonnyOMJ, or the plain font and the site's Bengali. */
function styleOf(bijoy: boolean, font: Font): { className: string; style?: CSSProperties } {
  if (font === "sutonny") return { className: "", style: { fontFamily: bijoy ? '"Pratna SutonnyMJ"' : '"Pratna SutonnyOMJ", var(--font-bengali)' } };
  return { className: bijoy ? "" : "font-bengali" };
}

/** Bijoy to Unicode and back, as the reader types: on its own, it goes by whether the text has Bengali letters. */
export default function BijoyTool() {
  const t = useSay();
  const [text, setText] = useState("");
  const [direction, setDirection] = useState<Direction>("auto");
  const [font, setFont] = useState<Font>("sutonny");
  const toBijoy = direction === "to_bijoy" || (direction === "auto" && isUnicodeBengali(text));
  const output = useMemo(() => (toBijoy ? unicodeToBijoy(text) : bijoyToUnicode(text)), [text, toBijoy]);
  // The text typed is Bijoy when it's being turned into Unicode.
  const input = styleOf(!toBijoy && !isUnicodeBengali(text), font);
  const shown = styleOf(toBijoy, font);

  return (
    <div>
      {font === "sutonny" && <style href="sutonny-fonts" precedence="default">{SUTONNY}</style>}
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        <Choice
          label={UL.bijoy.direction}
          value={direction}
          onPick={setDirection}
          options={[
            { id: "auto", label: UL.bijoy.auto },
            { id: "to_unicode", label: UL.bijoy.to_unicode },
            { id: "to_bijoy", label: UL.bijoy.to_bijoy },
          ]}
        />
        <Choice
          label={UL.bijoy.font}
          value={font}
          onPick={setFont}
          options={[
            { id: "sutonny", label: UL.bijoy.font_sutonny },
            { id: "plain", label: UL.bijoy.font_plain },
          ]}
        />
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="block">
          <span className="mb-1 flex items-baseline justify-between gap-2 text-xs text-muted">
            <L of={UL.bijoy.input} />
            {direction === "auto" && text.trim() && <L of={toBijoy ? UL.bijoy.found_unicode : UL.bijoy.found_bijoy} />}
          </span>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={10}
            spellCheck={false}
            placeholder={t(UL.bijoy.placeholder)}
            className={`${BOX} text-lg ${input.className}`}
            style={text ? input.style : undefined}
          />
        </label>
        <div>
          <div className="mb-1 flex items-center justify-between gap-2 text-xs text-muted">
            <L of={toBijoy ? UL.bijoy.output_bijoy : UL.bijoy.output_unicode} />
            {output && <CopyButton text={output} />}
          </div>
          <textarea value={output} readOnly rows={10} spellCheck={false} className={`${BOX} text-lg ${shown.className}`} style={shown.style} />
        </div>
      </div>
      {(toBijoy || font === "sutonny") && (
        <p className="mt-2 max-w-prose text-xs text-muted">
          <L of={font === "sutonny" ? UL.bijoy.font_sutonny_note : UL.bijoy.font_note} />
        </p>
      )}
    </div>
  );
}
