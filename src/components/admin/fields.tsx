"use client";

/* eslint-disable @typescript-eslint/no-explicit-any -- these edit plain JSON of any shape */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { Problem } from "@/lib/data/checks";

/**
 * Form fields that edit one value inside the entry, named by its path, such as
 * ["headword", "latin_script"]. They read and write through the editor's context, and show the
 * entry checks' problems about their own value.
 */

export type Path = (string | number)[];

export function getIn(value: any, path: Path): any {
  return path.reduce((current, key) => (current == null ? undefined : current[key]), value);
}

/** A copy of `value` with the value at `path` replaced. Missing objects on the way are created. */
export function setIn(value: any, path: Path, next: any): any {
  if (path.length === 0) return next;
  const [key, ...rest] = path;
  const base = value ?? (typeof key === "number" ? [] : {});
  const copy = Array.isArray(base) ? [...base] : { ...base };
  copy[key as any] = setIn(base[key as any], rest, next);
  return copy;
}

/** How a path is written in the page, so that a problem in the list can find its field. */
export const pathKey = (path: Path) => JSON.stringify(path);

interface Editor {
  get: (path: Path) => any;
  set: (path: Path, value: any) => void;
}

export const EditorContext = createContext<Editor | null>(null);
export const ProblemsContext = createContext<Problem[]>([]);

export function useEditor(): Editor {
  const editor = useContext(EditorContext);
  if (!editor) throw new Error("Admin fields need an EditorContext");
  return editor;
}

/** Whether a path is the prefix itself or somewhere inside it. */
export const startsWith = (path: Path, prefix: Path) => prefix.length <= path.length && prefix.every((key, index) => path[index] === key);

/**
 * The problems about a field: those at exactly its path, or, with `within`, anywhere inside it, as
 * for a list or a JSON box.
 */
export function useProblems(path: Path, within = false): Problem[] {
  const problems = useContext(ProblemsContext);
  return problems.filter((problem) => (within ? startsWith(problem.path, path) : pathKey(problem.path) === pathKey(path)));
}

export const INPUT =
  "w-full border border-stone-300 bg-[var(--color-ground)] px-2 py-1.5 text-sm text-stone-900 focus:border-accent aria-[invalid=true]:border-red-600 dark:border-stone-700 dark:text-stone-100 dark:aria-[invalid=true]:border-red-400";

/** Props that tie an input to its path: found from the problem list, and marked when it has an error. */
export function fieldProps(path: Path, problems: Problem[]) {
  return { "data-path": pathKey(path), "aria-invalid": problems.some((problem) => problem.level === "error") || undefined };
}

export function ProblemNotes({ problems }: { problems: Problem[] }) {
  if (problems.length === 0) return null;
  return (
    <span className="mt-1 block space-y-0.5 text-xs">
      {problems.map((problem, index) => (
        <span key={index} className={`block ${problem.level === "error" ? "text-red-700 dark:text-red-400" : "text-muted"}`}>
          {problem.message}
        </span>
      ))}
    </span>
  );
}

export function Field({ label, hint, problems = [], children }: { label: string; hint?: ReactNode; problems?: Problem[]; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-muted">{label}</span>
      {children}
      <ProblemNotes problems={problems} />
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

/** Two fields side by side on wider screens, such as the English and Bengali of one thing. */
export function Row({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 sm:grid-cols-2">{children}</div>;
}

export function Text({
  path,
  label,
  hint,
  multiline = false,
  bengali = false,
  placeholder,
}: {
  path: Path;
  label: string;
  hint?: ReactNode;
  multiline?: boolean;
  bengali?: boolean;
  placeholder?: string;
}) {
  const { get, set } = useEditor();
  const problems = useProblems(path);
  const value = get(path) ?? "";
  const props = {
    ...fieldProps(path, problems),
    value: typeof value === "string" ? value : String(value),
    placeholder,
    dir: "auto" as const,
    className: `${INPUT} ${bengali ? "font-bengali text-base" : ""}`,
    onChange: (event: { target: { value: string } }) => set(path, event.target.value),
  };
  return (
    <Field label={label} hint={hint} problems={problems}>
      {multiline ? <textarea rows={3} {...props} /> : <input type="text" {...props} />}
    </Field>
  );
}

/** A number, or blank. */
export function NumberField({ path, label, hint }: { path: Path; label: string; hint?: ReactNode }) {
  const { get, set } = useEditor();
  const problems = useProblems(path);
  const value = get(path);
  return (
    <Field label={label} hint={hint} problems={problems}>
      <input
        {...fieldProps(path, problems)}
        type="number"
        inputMode="decimal"
        value={typeof value === "number" ? value : ""}
        className={INPUT}
        onChange={(event) => set(path, event.target.value === "" ? "" : Number(event.target.value))}
      />
    </Field>
  );
}

/** A year such as -1500, kept as a number, or text such as "ca. 650 CE". */
export function YearField({ path, label, hint }: { path: Path; label: string; hint?: ReactNode }) {
  const { get, set } = useEditor();
  const problems = useProblems(path);
  const value = get(path);
  return (
    <Field label={label} hint={hint} problems={problems}>
      <input
        {...fieldProps(path, problems)}
        type="text"
        value={value ?? ""}
        className={INPUT}
        onChange={(event) => {
          const text = event.target.value;
          set(path, /^-?\d+$/.test(text.trim()) ? Number(text.trim()) : text);
        }}
      />
    </Field>
  );
}

export function Select({
  path,
  label,
  options,
  hint,
}: {
  path: Path;
  label: string;
  options: Array<[value: string, label: string]>;
  hint?: ReactNode;
}) {
  const { get, set } = useEditor();
  const problems = useProblems(path);
  const value = get(path) ?? "";
  // A value typed into the JSON that isn't an option still shows, so nothing is silently changed.
  const all = options.some(([option]) => option === value) || value === "" ? options : [...options, [value, value]];
  return (
    <Field label={label} hint={hint} problems={problems}>
      <select {...fieldProps(path, problems)} value={value} className={INPUT} onChange={(event) => set(path, event.target.value)}>
        <option value="">—</option>
        {all.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </Field>
  );
}

/** A yes or no. `unset` is what a missing or blank value means, such as `published`, which is on unless set to false. */
export function Check({ path, label, hint, unset = false }: { path: Path; label: string; hint?: ReactNode; unset?: boolean }) {
  const { get, set } = useEditor();
  const problems = useProblems(path);
  const value = get(path);
  const checked = value === undefined || value === null || value === "" ? unset : Boolean(value);
  return (
    <label className="flex items-start gap-2 text-sm">
      <input {...fieldProps(path, problems)} type="checkbox" className="mt-0.5" checked={checked} onChange={(event) => set(path, event.target.checked)} />
      <span>
        {label}
        {hint && <span className="block text-xs text-muted">{hint}</span>}
        <ProblemNotes problems={problems} />
      </span>
    </label>
  );
}

/** Several options ticked in the order they were ticked, such as name positions, most common first. */
export function Choices({ path, label, options, hint }: { path: Path; label: string; options: string[]; hint?: ReactNode }) {
  const { get, set } = useEditor();
  const problems = useProblems(path, true);
  const chosen: string[] = (get(path) ?? []).filter(Boolean);
  return (
    <fieldset data-path={pathKey(path)}>
      <legend className="mb-1 text-xs text-muted">{label}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {options.map((option) => (
          <label key={option} className="flex items-center gap-1.5 text-sm">
            <input
              type="checkbox"
              checked={chosen.includes(option)}
              onChange={(event) =>
                set(path, event.target.checked ? [...chosen, option] : chosen.filter((item) => item !== option))
              }
            />
            {option}
          </label>
        ))}
      </div>
      <ProblemNotes problems={problems} />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </fieldset>
  );
}

/** A list of short texts, one per line. Empty lines are dropped when you leave the box. */
export function Lines({ path, label, hint, bengali = false }: { path: Path; label: string; hint?: ReactNode; bengali?: boolean }) {
  const { get, set } = useEditor();
  const problems = useProblems(path, true);
  const items: string[] = get(path) ?? [];
  return (
    <Field label={label} hint={hint ?? "One per line."} problems={problems}>
      <textarea
        {...fieldProps(path, problems)}
        rows={Math.max(2, items.length + 1)}
        dir="auto"
        value={items.join("\n")}
        className={`${INPUT} ${bengali ? "font-bengali text-base" : ""}`}
        onChange={(event) => set(path, event.target.value.split("\n"))}
        onBlur={() => set(path, items.map((item) => item.trim()).filter(Boolean))}
      />
    </Field>
  );
}

/** "· 2 errors", for a heading that may be closed over the fields it counts. */
export function ProblemCount({ problems }: { problems: Problem[] }) {
  const errors = problems.filter((problem) => problem.level === "error").length;
  if (errors === 0) return null;
  return <span className="ml-1.5 text-xs text-red-700 dark:text-red-400">· {errors === 1 ? "1 error" : `${errors} errors`}</span>;
}

const SMALL_BUTTON =
  "inline-flex h-8 w-8 items-center justify-center text-muted hover:text-accent disabled:opacity-30 disabled:hover:text-muted";

/** A list of items, each edited by `children`, with buttons to add, move and remove them. */
export function List({
  path,
  label,
  itemLabel,
  blank,
  children,
}: {
  path: Path;
  label: string;
  itemLabel: (item: any, index: number) => string;
  /** A new item, given the items already there. */
  blank: (items: any[]) => any;
  children: (itemPath: Path, index: number) => ReactNode;
}) {
  const { get, set } = useEditor();
  const problems = useContext(ProblemsContext);
  const items: any[] = get(path) ?? [];
  const move = (from: number, to: number) => {
    const next = [...items];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    set(path, next);
  };
  return (
    <div data-path={pathKey(path)}>
      <p className="mb-2 text-xs text-muted">{label}</p>
      <ol className="space-y-3">
        {items.map((item, index) => (
          <li key={index} data-path={pathKey([...path, index])} className="border border-stone-200 p-3 dark:border-stone-800">
            <div className="mb-2 flex items-center gap-1">
              <span className="min-w-0 flex-1 truncate text-sm" dir="auto">
                {itemLabel(item, index)}
                <ProblemCount problems={problems.filter((problem) => startsWith(problem.path, [...path, index]))} />
              </span>
              <button type="button" aria-label="Move up" className={SMALL_BUTTON} disabled={index === 0} onClick={() => move(index, index - 1)}>
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Move down"
                className={SMALL_BUTTON}
                disabled={index === items.length - 1}
                onClick={() => move(index, index + 1)}
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Remove"
                className={SMALL_BUTTON}
                onClick={() => {
                  if (window.confirm(`Remove “${itemLabel(item, index)}”?`)) set(path, items.filter((_, other) => other !== index));
                }}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">{children([...path, index], index)}</div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="mt-2 inline-flex items-center gap-1 text-sm text-accent hover:underline"
        onClick={() => set(path, [...items, blank(items)])}
      >
        <Plus className="h-4 w-4" /> Add
      </button>
    </div>
  );
}

/**
 * Raw JSON for a part that's too deep for a form. Edits apply as soon as the JSON is valid. Until
 * then the box says what's wrong, and the entry keeps its last good value.
 */
export function JsonBox({ path, label, hint, rows = 16 }: { path: Path; label: string; hint?: ReactNode; rows?: number }) {
  const { get, set } = useEditor();
  const problems = useProblems(path, true);
  const value = get(path);
  const formatted = JSON.stringify(value ?? null, null, 2);
  const [text, setText] = useState(formatted);
  const [error, setError] = useState("");
  const focused = useRef(false);

  // Follow changes made elsewhere, such as in a form field, unless you're typing here.
  useEffect(() => {
    if (!focused.current) {
      setText(formatted);
      setError("");
    }
  }, [formatted]);

  return (
    <Field label={label} hint={hint} problems={problems}>
      <textarea
        {...fieldProps(path, problems)}
        rows={rows}
        spellCheck={false}
        value={text}
        className={`${INPUT} font-mono text-xs leading-relaxed`}
        onFocus={() => (focused.current = true)}
        onBlur={() => {
          focused.current = false;
          if (!error) setText(formatted);
        }}
        onChange={(event) => {
          setText(event.target.value);
          try {
            set(path, JSON.parse(event.target.value));
            setError("");
          } catch (problem) {
            setError((problem as Error).message);
          }
        }}
      />
      {error && <span className="mt-1 block text-xs text-red-700 dark:text-red-400">Not valid JSON yet: {error}</span>}
    </Field>
  );
}

/** A part of the form that opens and closes. `paths` are the parts of the entry it holds, to count their errors while it's closed. */
export function Group({ title, open = false, paths = [], children }: { title: string; open?: boolean; paths?: Path[]; children: ReactNode }) {
  const problems = useContext(ProblemsContext).filter((problem) => paths.some((path) => startsWith(problem.path, path)));
  return (
    <details open={open} className="border-t border-stone-200 py-3 dark:border-stone-800">
      <summary className="cursor-pointer select-none py-1 font-bengali text-lg">
        {title}
        <ProblemCount problems={problems} />
      </summary>
      <div className="mt-3 space-y-4">{children}</div>
    </details>
  );
}

/**
 * Brings a problem's field into view: opens whatever is closed around it, scrolls to it and puts the
 * cursor in it. A field that isn't on the page, such as one inside a closed part, is found by its
 * nearest enclosing part that is.
 */
export function revealPath(path: Path, tries = 6): boolean {
  for (let length = path.length; length >= 0; length -= 1) {
    const element = document.querySelector<HTMLElement>(`[data-path="${CSS.escape(pathKey(path.slice(0, length)))}"]`);
    if (!element) continue;
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement) parent.open = true;
    }
    // A closed part found on the way: open it, and look again once it's drawn, a level deeper each time.
    const opener = length < path.length && element.hasAttribute("data-part-tile") ? element.querySelector<HTMLElement>("[data-reveal-open]") : null;
    if (opener && tries > 0) {
      opener.click();
      setTimeout(() => revealPath(path, tries - 1), 30);
      return true;
    }
    element.scrollIntoView({ block: "center" });
    if (element.matches("input, select, textarea")) element.focus({ preventScroll: true });
    return true;
  }
  return false;
}
