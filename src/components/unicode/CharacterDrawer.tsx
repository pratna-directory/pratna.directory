"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { formatCodePoint, recordIn } from "@/lib/unicode/codepoint";
import { UL } from "@/lib/unicode/labels";
import { loadMeta, loadPage } from "@/lib/unicode/load";
import type { CharRecord, UnicodeMeta } from "@/lib/unicode/types";
import CharacterInspector from "./CharacterInspector";
import L, { useSay } from "./L";
import Writing from "@/components/brand/Writing";

/**
 * A character's details in a sheet that rises from the bottom of the screen, over the page: everything the
 * Unicode map's inspector shows, and a link to the map itself. A character linked inside it opens in its place.
 * Escape, the close button or a tap outside it closes it.
 */
export default function CharacterDrawer({ cp, onClose }: { cp: number | null; onClose: () => void }) {
  const t = useSay();
  // A character opened from inside the drawer, which holds until the page opens another one or closes it.
  const [inner, setInner] = useState<{ from: number; cp: number } | null>(null);
  const shown = cp === null ? null : inner && inner.from === cp ? inner.cp : cp;
  const go = useCallback((next: number) => cp !== null && setInner({ from: cp, cp: next }), [cp]);
  const [meta, setMeta] = useState<UnicodeMeta | null>(null);
  const [record, setRecord] = useState<CharRecord | undefined>();
  const [loading, setLoading] = useState(true);
  const closeButton = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (shown === null) return;
    let current = true;
    setLoading(true);
    loadMeta()
      .then(async (loaded) => {
        const page = await loadPage(loaded, shown).catch(() => undefined);
        if (!current) return;
        setMeta(loaded);
        setRecord(recordIn(page, shown));
      })
      .catch(() => {})
      .finally(() => current && setLoading(false));
    sheet.current?.scrollTo({ top: 0 });
    return () => {
      current = false;
    };
  }, [shown]);

  // While it's open: Escape closes it, the page behind doesn't scroll, and focus starts on Close and returns after.
  const open = cp !== null;
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    closeButton.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, [open, onClose]);

  if (!open || shown === null) return null;
  return (
    <div className="fixed inset-0 z-50">
      <button type="button" aria-label={t(UL.page.close)} onClick={onClose} className="drawer-backdrop absolute inset-0 bg-[rgba(28,25,23,0.45)]" />
      <div
        ref={sheet}
        role="dialog"
        aria-modal="true"
        aria-label={formatCodePoint(shown)}
        className="drawer-sheet absolute inset-x-0 bottom-0 max-h-[82vh] overflow-y-auto border-t border-stone-300 bg-[var(--color-ground)] shadow-2xl dark:border-stone-700"
      >
        <div className="sticky top-0 z-10 border-b border-stone-200 bg-[var(--color-ground)] dark:border-stone-800">
          <div aria-hidden="true" className="mx-auto mt-2 h-1 w-10 bg-stone-300 dark:bg-stone-700" />
          <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-2">
            <Link
              href={`/unicode/${formatCodePoint(shown)}`}
              className="text-sm underline decoration-1 underline-offset-2 hover:text-accent"
            >
              <L of={UL.page.open_in_map} />
            </Link>
            <span className="flex-1" />
            <button
              ref={closeButton}
              type="button"
              onClick={onClose}
              aria-label={t(UL.page.close)}
              className="inline-flex h-8 w-8 items-center justify-center border border-stone-300 hover:border-accent hover:text-accent dark:border-stone-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="mx-auto max-w-3xl px-4 pb-8 pt-4">
          {meta ? (
            <CharacterInspector meta={meta} cp={shown} record={record} loading={loading} onGo={go} />
          ) : (
            <Writing>
              <L of={UL.page.loading} />
            </Writing>
          )}
        </div>
      </div>
    </div>
  );
}
