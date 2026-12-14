"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { TransmissionNode } from "@/types/pratnakosha";
import T from "@/components/i18n/T";
import FormText from "./FormText";
import { EntryLink } from "@/components/typography/RichText";
import { bnTerm } from "@/lib/i18n/terms";
import { LABELS } from "@/lib/i18n/labels";
import UncertainMark from "./UncertainMark";

type Layout = "row" | "column";

function StageForm({ stage }: { stage: TransmissionNode }) {
  const form = <FormText node={stage} size="lg" />;
  return stage.linked_entry ? <EntryLink slug={stage.linked_entry}>{form}</EntryLink> : form;
}

function Stage({ stage }: { stage: TransmissionNode }) {
  return (
    <div>
      <div className="text-xs text-muted">
        <T bn={bnTerm(stage.language)} en={stage.language} />
        {stage.root && (
          <>
            {" · "}
            <T {...LABELS.trees.root} />
          </>
        )}
      </div>
      <StageForm stage={stage} />
      {stage.transliteration && stage.script_iso !== "Beng" && (
        <div className="text-sm italic text-stone-600 dark:text-stone-400">{stage.transliteration}</div>
      )}
    </div>
  );
}

/** The step into a stage: an arrow, or a ? where the step is a guess. It points the way the stages run. */
function Step({ stage, layout }: { stage: TransmissionNode; layout: Layout }) {
  if (layout === "row") {
    return stage.uncertain_link ? (
      <UncertainMark className="mx-1 mt-7" />
    ) : (
      <span aria-hidden="true" className="mt-6 text-muted">
        →
      </span>
    );
  }
  return stage.uncertain_link ? (
    <UncertainMark className="my-1.5 ml-1" />
  ) : (
    <span aria-hidden="true" className="ml-1 leading-none text-muted">
      ↓
    </span>
  );
}

function Stages({ stages, layout }: { stages: TransmissionNode[]; layout: Layout }) {
  return (
    <>
      {stages.map((stage, index) =>
        layout === "row" ? (
          <div key={index} className="flex shrink-0 items-start gap-x-2">
            {index > 0 && <Step stage={stage} layout="row" />}
            <Stage stage={stage} />
          </div>
        ) : (
          <div key={index} className="flex flex-col items-start gap-y-1">
            {index > 0 && <Step stage={stage} layout="column" />}
            <Stage stage={stage} />
          </div>
        )
      )}
    </>
  );
}

/**
 * The stages a name came through, oldest first. They run in a row with → when the row fits, and
 * stack in a column with ↓ when it doesn't, as on a phone, so a long chain never wraps onto a
 * second line. Whether it fits is measured from an invisible copy of the row, so it follows the
 * screen's width, the language shown and the fonts as they load.
 */
export default function StageChain({ stages }: { stages: TransmissionNode[] }) {
  const box = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  // Until measured: a column on phones and a row elsewhere, which is right most of the time.
  const [layout, setLayout] = useState<Layout | null>(null);

  useLayoutEffect(() => {
    const container = box.current;
    const measure = row.current;
    if (!container || !measure) return;
    const update = () => setLayout(measure.scrollWidth <= container.clientWidth + 1 ? "row" : "column");
    update();
    const observer = new ResizeObserver(update);
    observer.observe(container);
    observer.observe(measure);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} dir="ltr" className="relative min-w-0">
      <div ref={row} aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0 flex w-max items-start gap-x-2">
        <Stages stages={stages} layout="row" />
      </div>
      {layout === null ? (
        <>
          <div className="flex flex-col items-start gap-y-1 sm:hidden">
            <Stages stages={stages} layout="column" />
          </div>
          <div className="hidden items-start gap-x-2 sm:flex">
            <Stages stages={stages} layout="row" />
          </div>
        </>
      ) : layout === "row" ? (
        <div className="flex items-start gap-x-2">
          <Stages stages={stages} layout="row" />
        </div>
      ) : (
        <div className="flex flex-col items-start gap-y-1">
          <Stages stages={stages} layout="column" />
        </div>
      )}
    </div>
  );
}
