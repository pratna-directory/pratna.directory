"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Share2, X } from "lucide-react";
import T from "@/components/i18n/T";
import { drawCard, loadCardFonts, readColumn, type CardShape, type CardTheme } from "@/lib/shastra/verseCard";
import type { Bilingual } from "@/lib/shastra/types";
import { Segmented } from "./ShastraReader";

const SHAPES: Array<{ id: CardShape; bn: string; en: string }> = [
  { id: "portrait", bn: "লম্বা", en: "Portrait" },
  { id: "square", bn: "চৌকো", en: "Square" },
];
const THEMES: Array<{ id: CardTheme; bn: string; en: string }> = [
  { id: "light", bn: "লাইট", en: "Light" },
  { id: "dark", bn: "ডার্ক", en: "Dark" },
];

const BUTTON = "inline-flex h-9 items-center gap-1.5 border px-3 text-sm transition-colors disabled:opacity-40";

/** The title and the reference, without the words the reference repeats (নববির চল্লিশ হাদিস, চল্লিশ হাদিস ৭). */
function cited(title: string, label: string): string {
  const words = title.split(" ");
  const from = words.findIndex((_, index) => label.startsWith(`${words.slice(index).join(" ")} `));
  return [...(from < 0 ? words : words.slice(0, from)), label].join(" ");
}

/** A verse as a picture to share: a preview of the card, its few choices, and buttons to download or share it. */
export default function VerseCardDialog({
  row,
  versions,
  title,
  label,
  fileName,
  onClose,
}: {
  /** The verse's row in the reader, whose columns the card takes its text and fonts from. */
  row: HTMLElement;
  /** The columns shown, in their order in the row. */
  versions: Array<{ id: string; label: Bilingual }>;
  title: Bilingual;
  label: Bilingual;
  fileName: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [columns] = useState(() => {
    const cells = [...row.children].slice(1);
    return versions.flatMap((version, place) => {
      // A version without the verse has only a dash there, with no language.
      const text = cells[place]?.querySelector<HTMLElement>(":scope > p[lang]");
      const column = text && readColumn(version.id, text);
      return column?.paragraphs.length ? [column] : [];
    });
  });
  const [shown, setShown] = useState(() => columns.map((column) => column.id));
  const [shape, setShape] = useState<CardShape>("portrait");
  const [theme, setTheme] = useState<CardTheme>(() => (document.documentElement.classList.contains("dark") ? "dark" : "light"));
  const [ready, setReady] = useState(false);
  const [cut, setCut] = useState(false);
  const [said, setSaid] = useState<Bilingual | null>(null);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  useEffect(() => {
    let live = true;
    const chosen = columns.filter((column) => shown.includes(column.id));
    const english = document.documentElement.dataset.lang === "en";
    const citation = { main: cited(title.bn, label.bn), sub: english ? cited(title.en, label.en) : undefined };
    loadCardFonts(chosen, citation).then(() => {
      if (!live || !canvasRef.current) return;
      setCut(drawCard(canvasRef.current, { columns: chosen, citation, shape, theme }));
      setReady(true);
    });
    return () => {
      live = false;
    };
  }, [columns, shown, shape, theme, title.bn, title.en, label.bn, label.en]);

  const toggle = (id: string) =>
    setShown((was) => (!was.includes(id) ? [...was, id] : was.length > 1 ? was.filter((each) => each !== id) : was));

  const picture = () => new Promise<Blob | null>((resolve) => canvasRef.current!.toBlob(resolve, "image/png"));

  const save = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSaid({ bn: "ছবি ডাউনলোড হয়েছে", en: "Image downloaded" });
  };

  const download = async () => {
    const blob = await picture();
    if (blob) save(blob);
  };

  /** The device's share sheet where it takes pictures; else the picture is copied, or downloaded where that fails. */
  const share = async () => {
    const blob = await picture();
    if (!blob) return;
    const files = [new File([blob], fileName, { type: "image/png" })];
    if (navigator.canShare?.({ files })) {
      try {
        await navigator.share({ files });
        return;
      } catch (error) {
        // Closing the sheet without sharing isn't a failure.
        if ((error as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setSaid({ bn: "ছবি কপি হয়েছে", en: "Image copied" });
    } catch {
      save(blob);
    }
  };

  return (
    <dialog
      ref={ref}
      aria-label="ছবি হিসেবে শেয়ার / Share as an image"
      onClose={onClose}
      onMouseDown={(event) => {
        if (event.target === ref.current) ref.current.close();
      }}
      className="entry-dialog m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-xl overflow-y-auto border border-stone-300 bg-ground text-[color:var(--color-ink)] dark:border-stone-700"
    >
      <div className="space-y-3 p-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base">
            <T bn="ছবি হিসেবে শেয়ার" en="Share as an image" />
          </h2>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="text-muted transition-colors hover:text-accent">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`${title.en} ${label.en}`}
          className={`mx-auto max-h-[55dvh] max-w-full border border-stone-300 dark:border-stone-700 ${ready ? "" : "invisible"}`}
        />
        {cut && (
          <p className="text-xs text-muted">
            <T bn="লেখাটা বড়, তাই শেষের অংশ ছবিতে ধরেনি।" en="The text is too long for the card, so its end is cut." />
          </p>
        )}
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <Segmented label={{ bn: "আকার", en: "Shape" }} options={SHAPES} isOn={(id) => id === shape} onPick={setShape} />
          <Segmented label={{ bn: "রং", en: "Colour" }} options={THEMES} isOn={(id) => id === theme} onPick={setTheme} />
          {columns.length > 1 && (
            <Segmented
              label={{ bn: "লেখা", en: "Text" }}
              options={versions.filter((version) => columns.some((column) => column.id === version.id)).map((version) => ({ id: version.id, ...version.label }))}
              isOn={(id) => shown.includes(id)}
              onPick={toggle}
              multiple
            />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={share} disabled={!ready} className={`${BUTTON} border-accent bg-accent text-ground`}>
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <T bn="শেয়ার করুন" en="Share" />
          </button>
          <button
            type="button"
            onClick={download}
            disabled={!ready}
            className={`${BUTTON} border-stone-300 text-stone-600 hover:border-accent hover:text-accent dark:border-stone-700 dark:text-stone-400`}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <T bn="PNG ডাউনলোড" en="Download PNG" />
          </button>
          <span role="status" className="text-xs text-muted">
            {said && <T bn={said.bn} en={said.en} />}
          </span>
        </div>
      </div>
    </dialog>
  );
}
