"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Omega, X } from "lucide-react";
import Writing from "@/components/brand/Writing";
import { formatCodePoint, parseCodePoint } from "@/lib/unicode/codepoint";
import { insertText, remember } from "@/lib/unicode/insert";
import { loadSearch } from "@/lib/unicode/load";
import { buildSearchIndex, searchCharacters, type SearchIndex } from "@/lib/unicode/search";

const RECENT_KEY = "pratnakosha-admin-recent-characters";

/** Characters entries keep needing that keyboards don't have. */
const COMMON: Array<{ group: string; items: Array<[number, string]> }> = [
  {
    group: "Accents and marks",
    items: [
      [0x0951, "Devanagari stress sign udatta"],
      [0x0952, "Devanagari stress sign anudatta"],
      [0x1cda, "Vedic tone double svarita"],
      [0x0301, "Combining acute accent"],
      [0x0300, "Combining grave accent"],
      [0x0304, "Combining macron"],
      [0x0306, "Combining breve"],
      [0x0323, "Combining dot below"],
      [0x0325, "Combining ring below"],
      [0x0331, "Combining macron below"],
      [0x09cd, "Bengali sign virama (hasanta)"],
      [0x09bc, "Bengali sign nukta"],
      [0x0981, "Bengali sign candrabindu"],
    ],
  },
  {
    group: "Transliteration",
    items: [
      [0x0101, "a with macron"],
      [0x012b, "i with macron"],
      [0x016b, "u with macron"],
      [0x1e5b, "r with dot below"],
      [0x1e43, "m with dot below"],
      [0x1e47, "n with dot below"],
      [0x1e6d, "t with dot below"],
      [0x1e0d, "d with dot below"],
      [0x1e63, "s with dot below"],
      [0x015b, "s with acute"],
      [0x1e25, "h with dot below"],
      [0x02be, "Modifier letter right half ring (ʾalif, hamza)"],
      [0x02bf, "Modifier letter left half ring (ʿayn)"],
      [0x0294, "Glottal stop"],
      [0x0259, "Schwa"],
      [0x2081, "Subscript one (h₁)"],
      [0x2082, "Subscript two (h₂)"],
      [0x2083, "Subscript three (h₃)"],
      [0x221a, "Square root (√ for roots)"],
    ],
  },
  {
    group: "Invisible",
    items: [
      [0x200c, "Zero width non-joiner"],
      [0x200d, "Zero width joiner"],
      [0x00a0, "No-break space"],
    ],
  },
];

type Field = HTMLInputElement | HTMLTextAreaElement;
const isTextField = (element: EventTarget | null): element is Field =>
  (element instanceof HTMLTextAreaElement || (element instanceof HTMLInputElement && ["text", "search", ""].includes(element.type))) &&
  !element.closest("[data-character-picker]");

/** What the field is called on the form, for the picker to say where it will type. */
function fieldName(field: Field): string {
  const label = field.closest("label")?.querySelector("span")?.textContent?.trim();
  return label || field.getAttribute("aria-label") || field.dataset.path || "a field";
}

/** Changes a field's value the way typing would, so the form hears about it. */
function typeInto(field: Field, text: string) {
  const { value, caret } = insertText(field.value, field.selectionStart, field.selectionEnd, text);
  const prototype = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(field, value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.focus();
  requestAnimationFrame(() => field.setSelectionRange(caret, caret));
}

const SHORT_NAMES: Record<number, string> = { 0x200c: "ZWNJ", 0x200d: "ZWJ", 0x00a0: "NBSP", 0x0020: "SP" };

function Glyph({ cp }: { cp: number }) {
  const char = String.fromCodePoint(cp);
  // Marks sit on a dotted circle, as the Unicode charts draw them; invisible characters show a short name.
  if (/^[\p{Cc}\p{Cf}\p{Z}]$/u.test(char)) return <span className="font-mono text-[0.6rem]">{SHORT_NAMES[cp] ?? formatCodePoint(cp).slice(2)}</span>;
  return <span className="text-lg leading-none">{/^\p{M}$/u.test(char) ? `◌${char}` : char}</span>;
}

/**
 * A search for any Unicode character, by name or code, that types it into the form field used last: for
 * marks such as U+0951 that no keyboard has. It also keeps the characters used most often within reach.
 */
export default function CharacterPicker() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [target, setTarget] = useState<string>("");
  const [recent, setRecent] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const field = useRef<Field | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
      if (Array.isArray(saved)) setRecent(saved.filter((each) => Number.isInteger(each)));
    } catch {
      // Nothing remembered.
    }
    const onFocus = (event: FocusEvent) => {
      if (!isTextField(event.target)) return;
      field.current = event.target;
      setTarget(fieldName(event.target));
      setNote("");
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, []);

  useEffect(() => {
    if (!open || index) return;
    loadSearch()
      .then(([names, han]) => setIndex(buildSearchIndex(names, han)))
      .catch(() => setNote("The character names couldn't be loaded."));
  }, [open, index]);

  const hits = useMemo(() => {
    const text = query.trim();
    if (!text) return [];
    const direct = parseCodePoint(text);
    const named = index ? searchCharacters(text, index, 60) : [];
    return [...(direct !== null ? [{ cp: direct, label: "" }] : []), ...named.filter((hit) => hit.cp !== direct)];
  }, [query, index]);

  const insert = (cp: number) => {
    const into = field.current;
    if (!into || !document.contains(into)) {
      setNote("Click into a field first, then choose the character.");
      return;
    }
    typeInto(into, String.fromCodePoint(cp));
    const next = remember(recent, cp);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // Not remembered this time.
    }
  };

  // Choosing a character mustn't take the focus, and the cursor, out of the field.
  const keepFocus = (event: MouseEvent) => event.preventDefault();

  const chip = (cp: number, title: string) => (
    <button
      key={cp}
      type="button"
      title={`${formatCodePoint(cp)} ${title}`}
      onMouseDown={keepFocus}
      onClick={() => insert(cp)}
      className="flex h-8 min-w-[2rem] items-center justify-center border border-stone-300 px-1 hover:border-accent hover:text-accent dark:border-stone-700"
    >
      <Glyph cp={cp} />
    </button>
  );

  if (!open) {
    return (
      <button
        type="button"
        data-character-picker
        onMouseDown={keepFocus}
        onClick={() => setOpen(true)}
        title="Insert a character into the field you were typing in"
        className="fixed bottom-4 right-4 z-30 inline-flex items-center gap-1.5 border border-stone-300 bg-[var(--color-ground)] px-3 py-1.5 text-sm shadow-sm hover:border-accent hover:text-accent dark:border-stone-700"
      >
        <Omega className="h-4 w-4" />
        Insert a character
      </button>
    );
  }

  return (
    <div
      data-character-picker
      role="dialog"
      aria-label="Insert a character"
      className="fixed bottom-4 right-4 z-30 flex max-h-[70vh] w-[min(24rem,calc(100vw-2rem))] flex-col border border-stone-300 bg-[var(--color-ground)] text-sm shadow-lg dark:border-stone-700"
    >
      <div className="flex items-center gap-2 border-b border-stone-200 px-3 py-2 dark:border-stone-800">
        <p className="min-w-0 flex-1 truncate text-xs text-muted">
          {target ? (
            <>
              Types into <span className="text-stone-900 dark:text-stone-100">{target}</span>
            </>
          ) : (
            "Click into a field, then choose a character."
          )}
        </p>
        <button type="button" aria-label="Close" onMouseDown={keepFocus} onClick={() => setOpen(false)} className="text-muted hover:text-accent">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="overflow-y-auto px-3 py-2">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Name or code: udatta, dot below, U+0951"
          aria-label="Find a character"
          className="h-8 w-full border border-stone-300 bg-transparent px-2 text-sm outline-none focus:border-accent dark:border-stone-700"
        />
        {note && <p className="mt-2 text-xs text-red-700 dark:text-red-400">{note}</p>}

        {query.trim() ? (
          <ul className="mt-2">
            {hits.length === 0 ? (
              <li className="py-1 text-xs text-muted">{index ? "Nothing found." : <Writing inline>Loading names…</Writing>}</li>
            ) : (
              hits.map((hit) => (
                <li key={hit.cp}>
                  <button
                    type="button"
                    onMouseDown={keepFocus}
                    onClick={() => insert(hit.cp)}
                    className="flex w-full items-baseline gap-2 px-1 py-1 text-left hover:bg-stone-100 dark:hover:bg-stone-900"
                  >
                    <span className="w-8 shrink-0 text-center">
                      <Glyph cp={hit.cp} />
                    </span>
                    <span className="w-16 shrink-0 font-mono text-xs text-accent">{formatCodePoint(hit.cp)}</span>
                    <span className="min-w-0 truncate font-mono text-[0.65rem] uppercase text-muted">{hit.label}</span>
                  </button>
                </li>
              ))
            )}
          </ul>
        ) : (
          <div className="mt-2 space-y-2">
            {recent.length > 0 && (
              <div>
                <p className="mb-1 text-xs text-muted">Used lately</p>
                <div className="flex flex-wrap gap-1">{recent.map((cp) => chip(cp, ""))}</div>
              </div>
            )}
            {COMMON.map(({ group, items }) => (
              <div key={group}>
                <p className="mb-1 text-xs text-muted">{group}</p>
                <div className="flex flex-wrap gap-1">{items.map(([cp, title]) => chip(cp, title))}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
