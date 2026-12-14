"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import T from "@/components/i18n/T";
import { toBnDigits } from "@/lib/format";
import { KUFIC_NAME_GROUPS } from "@/lib/calligraphy/kufic-names";
import { compose, fitsEditor, KEYBOARD, parse, versions, type Glyph } from "@/lib/calligraphy/kufic-text";
import {
  at,
  blank,
  checks,
  clearRegion,
  DEFAULT_STYLE,
  decode,
  DOT,
  EMPTY,
  encode,
  FILLED,
  flip,
  inside,
  lineCells,
  lockedEnd,
  MAX_SIDE,
  moveRegion,
  paint,
  PRESETS,
  renderSvg,
  resize,
  rotate90,
  stats,
  trim,
  type Box,
  type Cell,
  type Grid,
  type KuficStyle,
  type Point,
  type PresetId,
} from "@/lib/calligraphy/kufic";

type Tool = "draw" | "dot" | "erase" | "select";

const CELL = 40;
const PAD = 1;
const BOX = "border border-stone-300 bg-transparent px-2 py-1 outline-none focus:border-accent dark:border-stone-700";
const BUTTON = "inline-flex h-8 items-center justify-center border border-stone-300 px-3 text-sm hover:border-accent hover:text-accent disabled:opacity-40 dark:border-stone-700";
const ON = "border-accent bg-accent text-ground hover:text-ground";
const STORE = "pratna.kufic.projects";

const PRESET_NAMES: Record<PresetId, { bn: string; en: string }> = {
  default: { bn: "সাধারণ", en: "Default" },
  outline: { bn: "আউটলাইন", en: "Outline" },
  carpet: { bn: "গালিচা", en: "Carpet" },
  maze: { bn: "গোলকধাঁধা", en: "Maze" },
  retro: { bn: "রেট্রো", en: "Retro" },
  narrow: { bn: "সরু", en: "Narrow" },
  liquid: { bn: "তরল", en: "Liquid" },
};

const CHECK_NAMES = {
  thick: { bn: "দাগ এক ঘর মোটা (২×২ ঘর ভরা নয়)", en: "Strokes one cell thick (no 2×2 blocks)" },
  diagonal: { bn: "দাগ ঘরের পাশে পাশে জোড়া, কোনায় নয়", en: "Strokes join along an edge, not at a corner" },
  single: { bn: "একা পড়ে থাকা ঘর নেই", en: "No stray single cells" },
  margin: { bn: "চারপাশে এক ঘর ফাঁকা", en: "An empty cell all round" },
} as const;

const SELF_CHECKS: Array<{ bn: string; en: string }> = [
  { bn: "প্রতিটি হরফ আলাদা করে পড়া যায়", en: "Each letter reads on its own" },
  { bn: "দাগের মাঝের ফাঁক সমান (প্রায় এক ঘর)", en: "The gaps between strokes are even (about one cell)" },
  { bn: "নুকতা সেখানেই, যেখানে হরফের তা দরকার", en: "Dots sit where the letter needs them, not where there is room" },
  { bn: "কোনো দিক অন্য দিকের চেয়ে অনেক ভারী নয়", en: "No side is much heavier than another" },
  { bn: "দূর থেকে দেখেও শব্দটা পড়া যায়", en: "From a distance, the word still reads" },
];

interface Saved {
  code: string;
  style: KuficStyle;
  updated: number;
}

const load = (): Record<string, Saved> => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORE) ?? "{}");
    // Anything but a plain record (a stray "null", say) is as good as nothing saved.
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, Saved>) : {};
  } catch {
    return {};
  }
};

function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Slider({ label, value, min, max, step = 0.01, onChange }: { label: ReactNode; value: number; min: number; max: number; step?: number; onChange: (value: number) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="w-28 shrink-0 text-muted">{label}</span>
      <input type="range" className="min-w-0 flex-1" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
      <span className="w-10 text-right text-xs tabular-nums text-muted">{Math.round(value * 100) / 100}</span>
    </label>
  );
}

/**
 * A size box that takes what is typed only when it is done (Enter, or leaving the box): while "20" is being replaced by
 * "30" it passes through "3", and resizing then would cut the drawing down.
 */
function SizeInput({ value, onCommit }: { value: number; onCommit: (value: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const apply = () => {
    const size = Math.round(Number(draft));
    if (draft.trim() && Number.isFinite(size) && size >= 1 && size <= MAX_SIDE) {
      if (size !== value) onCommit(size);
      setDraft(String(size));
    } else setDraft(String(value));
  };
  return <input type="number" min={1} max={MAX_SIDE} value={draft} className={`${BOX} w-16`} onChange={(event) => setDraft(event.target.value)} onBlur={apply} onKeyDown={(event) => event.key === "Enter" && apply()} />;
}

function Swatch({ label, value, onChange, none }: { label: ReactNode; value: string; onChange: (value: string) => void; none?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="color" value={value === "none" ? "#000000" : value} onChange={(event) => onChange(event.target.value)} />
      {label}
      {none && (
        <label className="ml-1 flex items-center gap-1 text-xs text-muted">
          <input type="checkbox" checked={value === "none"} onChange={(event) => onChange(event.target.checked ? "none" : "#1f1a17")} />
          <T bn="নেই" en="none" />
        </label>
      )}
    </label>
  );
}

/** One letter shape, drawn small, for choosing between shapes. */
function GlyphThumb({ glyph }: { glyph: Glyph }) {
  const cells: ReactNode[] = [];
  glyph.rows.forEach((row, y) => [...row].forEach((cell, x) => cell === "#" && cells.push(<rect key={`${x},${y}`} x={x} y={y} width={1} height={1} />)));
  const w = glyph.rows[0].length;
  return (
    <svg viewBox={`-0.5 -0.5 ${w + 1} ${glyph.rows.length + 1}`} height={Math.min(40, (glyph.rows.length + 1) * 5)} width={(w + 1) * 5} fill="currentColor" aria-hidden="true">
      {cells}
    </svg>
  );
}

/** A square Kufic grid editor: paint strokes cell by cell, style them, check the rules, and take the SVG away. */
export default function KuficEditor() {
  const [grid, setGrid] = useState<Grid>(() => blank(18, 10));
  const [past, setPast] = useState<Grid[]>([]);
  const [future, setFuture] = useState<Grid[]>([]);
  const [tool, setTool] = useState<Tool>("draw");
  const [horizontal, setHorizontal] = useState(false);
  const [vertical, setVertical] = useState(false);
  const [zoom, setZoom] = useState(28);
  const [showGrid, setShowGrid] = useState(true);
  const [showChecks, setShowChecks] = useState(true);
  const [style, setStyle] = useState<KuficStyle>(DEFAULT_STYLE);
  const [preset, setPreset] = useState<PresetId | "custom">("default");
  const [paper, setPaper] = useState("#f6f1e7");
  const [transparent, setTransparent] = useState(false);
  const [panel, setPanel] = useState<"style" | "rules" | "numbers" | "text">("style");
  const [selection, setSelection] = useState<Box | null>(null);
  const [name, setName] = useState("");
  const [saved, setSaved] = useState<Record<string, Saved>>({});
  const [selfChecked, setSelfChecked] = useState<boolean[]>(SELF_CHECKS.map(() => false));
  const [hover, setHover] = useState<Point | null>(null);
  const [notice, setNotice] = useState("");
  const [text, setText] = useState("");
  const [showKeys, setShowKeys] = useState(false);
  const [withDots, setWithDots] = useState(true);
  const [version, setVersion] = useState(0);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [letter, setLetter] = useState<number | null>(null);
  const [nameGroup, setNameGroup] = useState<string>(KUFIC_NAME_GROUPS[0].id);
  const [nameQuery, setNameQuery] = useState("");
  const frame = useRef<HTMLDivElement>(null);
  const stroke = useRef<{ start: Point; last: Point; base: Grid; value: Cell; select: boolean } | null>(null);
  const gridRef = useRef(grid);
  gridRef.current = grid;

  const flash = (message: string) => {
    setNotice(message);
    setTimeout(() => setNotice(""), 1800);
  };

  // A shared link, and the saved projects.
  useEffect(() => {
    setSaved(load());
    const shared = new URLSearchParams(window.location.hash.slice(1)).get("g");
    const decoded = shared ? decode(shared) : null;
    if (decoded) setGrid(decoded);
  }, []);

  const commit = useCallback((next: Grid) => {
    if (next === gridRef.current) return;
    setPast((stack) => [...stack.slice(-99), gridRef.current]);
    setFuture([]);
    setGrid(next);
  }, []);

  // One step back or forward moves the grid between the two stacks. It reads them from refs and sets each state on its
  // own: a state setter called from inside another's updater runs twice under React's strict mode, and would stack twice.
  const pastRef = useRef(past);
  pastRef.current = past;
  const futureRef = useRef(future);
  futureRef.current = future;

  const undo = useCallback(() => {
    const stack = pastRef.current;
    if (!stack.length) return;
    const now = gridRef.current;
    setFuture((ahead) => [...ahead, now]);
    setGrid(stack[stack.length - 1]);
    setPast(stack.slice(0, -1));
  }, []);

  const redo = useCallback(() => {
    const stack = futureRef.current;
    if (!stack.length) return;
    const now = gridRef.current;
    setPast((behind) => [...behind, now]);
    setGrid(stack[stack.length - 1]);
    setFuture(stack.slice(0, -1));
  }, []);

  const mirror = useMemo(() => ({ horizontal, vertical }), [horizontal, vertical]);
  const artwork = useMemo(() => renderSvg(grid, style, { cell: CELL, pad: PAD }), [grid, style]);
  const rules = useMemo(() => checks(grid), [grid]);
  const numbers = useMemo(() => stats(grid), [grid]);
  const violations = useMemo(() => new Set(rules.flatMap((check) => check.cells.map((cell) => `${cell.x},${cell.y}`))), [rules]);

  const setStyleValue = <K extends keyof KuficStyle>(key: K, value: KuficStyle[K]) => {
    setStyle((current) => ({ ...current, [key]: value }));
    setPreset("custom");
  };

  const choosePreset = (id: PresetId) => {
    // A look changes the shape of the strokes and their colours, but dots keep their own.
    setStyle((current) => ({ ...DEFAULT_STYLE, dotColor: current.dotColor, dotSize: current.dotSize, dotRotation: current.dotRotation, ...PRESETS[id] }));
    setPreset(id);
  };

  /** The cell under a pointer. */
  const cellAt = (event: { clientX: number; clientY: number }, element: Element): Point => {
    const rect = element.getBoundingClientRect();
    const cellsPerPixel = (grid.w + 2 * PAD) / rect.width;
    return { x: Math.floor((event.clientX - rect.left) * cellsPerPixel - PAD), y: Math.floor((event.clientY - rect.top) * cellsPerPixel - PAD) };
  };

  const down = (event: ReactPointerEvent<SVGSVGElement>) => {
    // Only the main button draws; a right click is for the browser's own menu.
    if (event.pointerType === "mouse" && event.button !== 0) return;
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    const cell = cellAt(event, event.currentTarget);
    if (tool === "select") {
      setSelection({ x: cell.x, y: cell.y, w: 1, h: 1 });
      stroke.current = { start: cell, last: cell, base: grid, value: EMPTY, select: true };
      return;
    }
    const value: Cell = tool === "erase" ? EMPTY : tool === "dot" ? DOT : FILLED;
    // A click on a stroke with the draw tool takes it away again, as a switch.
    const toggled: Cell = tool !== "erase" && at(grid, cell.x, cell.y) === value ? EMPTY : value;
    stroke.current = { start: cell, last: cell, base: grid, value: toggled, select: false };
    setGrid(paint(grid, [cell], toggled, mirror));
  };

  const move = (event: ReactPointerEvent<SVGSVGElement>) => {
    const cell = cellAt(event, event.currentTarget);
    setHover(inside(grid, cell.x, cell.y) ? cell : null);
    const current = stroke.current;
    if (!current || (cell.x === current.last.x && cell.y === current.last.y && !event.shiftKey)) return;
    if (current.select) {
      const x = Math.max(0, Math.min(current.start.x, cell.x));
      const y = Math.max(0, Math.min(current.start.y, cell.y));
      setSelection({ x, y, w: Math.min(grid.w - 1, Math.max(current.start.x, cell.x)) - x + 1, h: Math.min(grid.h - 1, Math.max(current.start.y, cell.y)) - y + 1 });
      current.last = cell;
      return;
    }
    if (event.shiftKey) {
      // Held, the stroke runs straight from where it began, and is drawn again from the grid as it was.
      setGrid(paint(current.base, lineCells(current.start, lockedEnd(current.start, cell)), current.value, mirror));
    } else {
      const from = current.last;
      setGrid((now) => paint(now, lineCells(from, cell), current.value, mirror));
    }
    current.last = cell;
  };

  const up = () => {
    const current = stroke.current;
    stroke.current = null;
    if (!current || current.select) return;
    // The whole stroke is one step back.
    if (gridRef.current !== current.base) {
      setPast((stack) => [...stack.slice(-99), current.base]);
      setFuture([]);
    }
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((event.target as HTMLElement).tagName)) return;
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if ((event.ctrlKey || event.metaKey) && key === "y") {
        event.preventDefault();
        redo();
      } else if (!event.ctrlKey && !event.metaKey && !event.altKey) {
        if (key === "d" || key === "p") setTool("draw");
        else if (key === "o") setTool("dot");
        else if (key === "e") setTool("erase");
        else if (key === "s") setTool("select");
        else if (key === "escape") setSelection(null);
        else if (selection && (key === "delete" || key === "backspace")) {
          event.preventDefault();
          commit(clearRegion(gridRef.current, selection));
        } else if (selection && key.startsWith("arrow")) {
          event.preventDefault();
          const dx = key === "arrowleft" ? -1 : key === "arrowright" ? 1 : 0;
          const dy = key === "arrowup" ? -1 : key === "arrowdown" ? 1 : 0;
          // At the grid's edge the selection stops: moved further, the cells that left the grid would be lost.
          const inked = (cells: Cell[]) => cells.filter((cell) => cell !== EMPTY).length;
          const moved = moveRegion(gridRef.current, selection, dx, dy);
          if (inked(moved.cells) < inked(gridRef.current.cells)) return;
          commit(moved);
          setSelection({ ...selection, x: selection.x + dx, y: selection.y + dy });
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, selection, commit]);

  const fileSvg = () => renderSvg(grid, style, { cell: CELL, pad: PAD, crop: true, paper: transparent ? undefined : paper });

  const savePng = () => {
    const { svg, width, height } = fileSvg();
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = width * 2;
      canvas.height = height * 2;
      canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => blob && download("kufic.png", blob));
    };
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  };

  const shareLink = () => `${window.location.origin}${window.location.pathname}#g=${encodeURIComponent(encode(grid))}`;

  const save = () => {
    const title = name.trim() || "—";
    const all = { ...load(), [title]: { code: encode(grid), style, updated: Date.now() } };
    localStorage.setItem(STORE, JSON.stringify(all));
    setSaved(all);
    setName(title);
    flash("✓");
  };

  const open = (title: string) => {
    const project = saved[title];
    const decoded = project && decode(project.code);
    if (!decoded) return;
    commit(decoded);
    setStyle({ ...DEFAULT_STYLE, ...project.style });
    setPreset("custom");
    setName(title);
    setSelection(null);
  };

  const forget = (title: string) => {
    const all = load();
    delete all[title];
    localStorage.setItem(STORE, JSON.stringify(all));
    setSaved(all);
  };

  // Arabic text as square Kufic: every version of it, and the shapes each letter can take.
  const parsed = useMemo(() => parse(text), [text]);
  const options = useMemo(() => ({ dots: withDots }), [withDots]);
  const all = useMemo(() => (parsed.items.length ? versions(parsed, 24, options) : []), [parsed, options]);
  const current = Math.min(version, Math.max(0, all.length - 1));
  const choices = useMemo(() => (all[current] ?? []).map((choice, index) => picks[index] ?? choice), [all, current, picks]);
  const drawn = useMemo(() => (parsed.items.length ? compose(parsed, choices, options) : null), [parsed, choices, options]);
  const chooseName = (ar: string) => {
    setText(ar);
    setVersion(0);
    setPicks({});
    setLetter(null);
  };
  const names = useMemo(() => {
    const query = nameQuery.trim().toLowerCase();
    const pool = query ? KUFIC_NAME_GROUPS.flatMap((group) => group.names) : (KUFIC_NAME_GROUPS.find((group) => group.id === nameGroup)?.names ?? []);
    const found = query ? pool.filter((name) => name.ar.includes(query) || name.bn.includes(query) || name.en.toLowerCase().includes(query)) : pool;
    return found.filter((name, index, list) => list.findIndex((other) => other.ar === name.ar) === index);
  }, [nameGroup, nameQuery]);
  const typed = (chars: string) => {
    setText((now) => now + chars);
    setVersion(0);
    setPicks({});
    setLetter(null);
  };
  const step = (by: number) => {
    setVersion((now) => (now + by + all.length) % all.length);
    setPicks({});
  };
  const tooBig = drawn ? !fitsEditor(drawn) : false;
  const useText = () => {
    if (!drawn || tooBig) return;
    commit(drawn);
    setSelection(null);
    flash("✓");
  };

  const width = (grid.w + 2 * PAD) * zoom;
  const height = (grid.h + 2 * PAD) * zoom;
  const toolButton = (id: Tool, label: ReactNode, key: string) => (
    <button type="button" aria-pressed={tool === id} title={key.toUpperCase()} onClick={() => setTool(id)} className={`${BUTTON} ${tool === id ? ON : ""}`}>
      {label}
    </button>
  );

  return (
    <div ref={frame} className="grid gap-6 bg-ground lg:grid-cols-[1fr_21rem]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {toolButton("draw", <T bn="আঁকা" en="Draw" />, "d")}
          {toolButton("dot", <T bn="নুকতা" en="Dot" />, "o")}
          {toolButton("erase", <T bn="মোছা" en="Erase" />, "e")}
          {toolButton("select", <T bn="বাছাই" en="Select" />, "s")}
          <span className="mx-1 h-5 w-px bg-stone-300 dark:bg-stone-700" />
          <button type="button" aria-pressed={horizontal} className={`${BUTTON} ${horizontal ? ON : ""}`} onClick={() => setHorizontal(!horizontal)} title="↔"><T bn="আয়না ↔" en="Mirror ↔" /></button>
          <button type="button" aria-pressed={vertical} className={`${BUTTON} ${vertical ? ON : ""}`} onClick={() => setVertical(!vertical)} title="↕"><T bn="আয়না ↕" en="Mirror ↕" /></button>
          <button type="button" className={BUTTON} onClick={() => { commit(rotate90(grid)); setSelection(null); }}><T bn="ঘোরান" en="Rotate" /></button>
          <button type="button" className={BUTTON} onClick={() => commit(flip(grid, "x"))}><T bn="উল্টান ↔" en="Flip ↔" /></button>
          <button type="button" className={BUTTON} onClick={() => commit(flip(grid, "y"))}><T bn="উল্টান ↕" en="Flip ↕" /></button>
          <span className="mx-1 h-5 w-px bg-stone-300 dark:bg-stone-700" />
          <button type="button" className={BUTTON} disabled={!past.length} onClick={undo}><T bn="আনডু" en="Undo" /></button>
          <button type="button" className={BUTTON} disabled={!future.length} onClick={redo}><T bn="রিডু" en="Redo" /></button>
          <button type="button" className={BUTTON} onClick={() => { commit(blank(grid.w, grid.h)); setSelection(null); }}><T bn="সব মুছুন" en="Clear" /></button>
          <button type="button" className={BUTTON} onClick={() => commit(trim(grid))}><T bn="ছাঁটুন" en="Trim" /></button>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <label className="flex items-center gap-1">
            <T bn="চওড়া" en="Width" />
            <SizeInput value={grid.w} onCommit={(w) => commit(resize(grid, w, grid.h))} />
          </label>
          <label className="flex items-center gap-1">
            <T bn="উচ্চতা" en="Height" />
            <SizeInput value={grid.h} onCommit={(h) => commit(resize(grid, grid.w, h))} />
          </label>
          <label className="flex items-center gap-2">
            <T bn="জুম" en="Zoom" />
            <input type="range" min={10} max={64} value={zoom} onChange={(event) => setZoom(Number(event.target.value))} />
          </label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={showGrid} onChange={(event) => setShowGrid(event.target.checked)} /><T bn="গ্রিড" en="Grid" /></label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={showChecks} onChange={(event) => setShowChecks(event.target.checked)} /><T bn="ভুল দেখান" en="Show faults" /></label>
          <button type="button" className={BUTTON} onClick={() => frame.current?.requestFullscreen?.()}><T bn="ফুল স্ক্রিন" en="Full screen" /></button>
        </div>

        <div className="mt-3 overflow-auto border border-stone-300 dark:border-stone-700" style={{ background: transparent ? "repeating-conic-gradient(#8881 0 25%, transparent 0 50%) 0 0 / 16px 16px" : paper }}>
          <div className="relative mx-auto" style={{ width, height }}>
            <div className="absolute inset-0 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: artwork.svg }} />
            <svg
              viewBox={`0 0 ${(grid.w + 2 * PAD) * CELL} ${(grid.h + 2 * PAD) * CELL}`}
              className="absolute inset-0 h-full w-full touch-none"
              style={{ cursor: tool === "select" ? "crosshair" : tool === "erase" ? "cell" : "pointer" }}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
              onPointerLeave={() => setHover(null)}
            >
              <g transform={`translate(${PAD * CELL} ${PAD * CELL})`}>
                {showGrid && (
                  <g stroke="#8886" strokeWidth={1}>
                    {Array.from({ length: grid.w + 1 }, (_, x) => <line key={`x${x}`} x1={x * CELL} y1={0} x2={x * CELL} y2={grid.h * CELL} />)}
                    {Array.from({ length: grid.h + 1 }, (_, y) => <line key={`y${y}`} x1={0} y1={y * CELL} x2={grid.w * CELL} y2={y * CELL} />)}
                  </g>
                )}
                {showChecks && [...violations].map((key) => {
                  const [x, y] = key.split(",").map(Number);
                  return <rect key={key} x={x * CELL + 3} y={y * CELL + 3} width={CELL - 6} height={CELL - 6} fill="none" stroke="#dc2626" strokeWidth={3} strokeDasharray="6 4" pointerEvents="none" />;
                })}
                {hover && tool !== "select" && <rect x={hover.x * CELL} y={hover.y * CELL} width={CELL} height={CELL} fill="#2563eb" opacity={0.25} pointerEvents="none" />}
                {selection && <rect x={selection.x * CELL} y={selection.y * CELL} width={selection.w * CELL} height={selection.h * CELL} fill="#2563eb" fillOpacity={0.1} stroke="#2563eb" strokeWidth={3} strokeDasharray="8 5" pointerEvents="none" />}
              </g>
            </svg>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted">
          <T bn="টেনে আঁকুন। Shift চেপে রাখলে দাগ সোজা হবে। বাছাই করা অংশ অ্যারো কি দিয়ে সরান, Delete চাপলে মুছে যাবে।" en="Drag to draw; hold Shift for a straight stroke. After selecting, move with the arrow keys and clear with Delete." />
          {notice && <span className="ml-2 text-accent">{notice}</span>}
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={BUTTON} disabled={!numbers.filled && !numbers.dots} onClick={() => download("kufic.svg", new Blob([fileSvg().svg], { type: "image/svg+xml" }))}>SVG</button>
          <button type="button" className={BUTTON} disabled={!numbers.filled && !numbers.dots} onClick={savePng}>PNG</button>
          <button type="button" className={BUTTON} disabled={!numbers.filled && !numbers.dots} onClick={() => navigator.clipboard?.writeText(fileSvg().svg).then(() => flash("✓"), () => flash("✗"))}><T bn="SVG কপি" en="Copy SVG" /></button>
          <button type="button" className={BUTTON} onClick={() => { window.history.replaceState(null, "", shareLink()); navigator.clipboard?.writeText(shareLink()).then(() => flash("✓"), () => flash("✗")); }}><T bn="লিংক কপি" en="Copy link" /></button>
        </div>
      </div>

      <aside className="min-w-0 text-sm">
        <div role="tablist" className="flex border-b border-stone-200 dark:border-stone-800">
          {([["style", { bn: "রূপ", en: "Style" }], ["rules", { bn: "নিয়ম", en: "Rules" }], ["numbers", { bn: "সংখ্যা", en: "Numbers" }], ["text", { bn: "লেখা থেকে", en: "From text" }]] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={panel === id} onClick={() => setPanel(id)} className={`-mb-px border-b-2 px-3 py-2 ${panel === id ? "border-accent text-accent" : "border-transparent text-stone-600 hover:text-accent dark:text-stone-400"}`}>
              <T bn={label.bn} en={label.en} />
            </button>
          ))}
        </div>

        {panel === "style" && (
          <div className="mt-3 flex flex-col gap-3">
            <div className="grid grid-cols-4 gap-1">
              {(Object.keys(PRESETS) as PresetId[]).map((id) => (
                <button key={id} type="button" aria-pressed={preset === id} onClick={() => choosePreset(id)} className={`${BUTTON} px-1 text-xs ${preset === id ? ON : ""}`}>
                  <T bn={PRESET_NAMES[id].bn} en={PRESET_NAMES[id].en} />
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              <Swatch label={<T bn="ভরাট" en="Fill" />} value={style.fill} onChange={(value) => setStyleValue("fill", value)} none />
              <Swatch label={<T bn="কিনারা" en="Border" />} value={style.border} onChange={(value) => setStyleValue("border", value)} none />
              <Swatch label={<T bn="নুকতা" en="Dots" />} value={style.dotColor} onChange={(value) => setStyleValue("dotColor", value)} />
              <Swatch label={<T bn="আভা" en="Extend" />} value={style.extendColor} onChange={(value) => setStyleValue("extendColor", value)} />
              <Swatch label={<T bn="ছায়া" en="Shadow" />} value={style.shadowColor} onChange={(value) => setStyleValue("shadowColor", value)} />
              <label className="flex items-center gap-2"><input type="color" value={paper} disabled={transparent} onChange={(event) => setPaper(event.target.value)} /><T bn="কাগজ" en="Paper" /></label>
              <label className="flex items-center gap-1"><input type="checkbox" checked={transparent} onChange={(event) => setTransparent(event.target.checked)} /><T bn="স্বচ্ছ" en="Transparent" /></label>
            </div>
            <Slider label={<T bn="কোনা গোল" en="Corner" />} value={style.corner} min={0} max={0.5} onChange={(value) => setStyleValue("corner", value)} />
            <label className="flex items-center gap-2"><input type="checkbox" checked={style.roundInner} onChange={(event) => setStyleValue("roundInner", event.target.checked)} /><T bn="ভেতরের কোনাও গোল" en="Round inner corners too" /></label>
            <Slider label={<T bn="কিনারা কত মোটা" en="Border" />} value={style.borderWidth} min={0} max={0.3} onChange={(value) => setStyleValue("borderWidth", value)} />
            <Slider label={<T bn="ঘরের ফাঁক" en="Cell gap" />} value={style.gap} min={0} max={0.3} onChange={(value) => setStyleValue("gap", value)} />
            <Slider label={<T bn="সরু করা" en="Narrow" />} value={style.narrow} min={0} max={0.4} onChange={(value) => setStyleValue("narrow", value)} />
            <Slider label={<T bn="নুকতার মাপ" en="Dot size" />} value={style.dotSize} min={0.2} max={1} onChange={(value) => setStyleValue("dotSize", value)} />
            <Slider label={<T bn="নুকতা ঘোরানো" en="Dot turn" />} value={style.dotRotation} min={0} max={90} step={1} onChange={(value) => setStyleValue("dotRotation", value)} />
            <Slider label={<T bn="আভা" en="Extend" />} value={style.extend} min={0} max={0.6} onChange={(value) => setStyleValue("extend", value)} />
            <Slider label={<T bn="আভা কতটা গাঢ়" en="Extend opacity" />} value={style.extendOpacity} min={0} max={1} onChange={(value) => setStyleValue("extendOpacity", value)} />
            <Slider label={<T bn="ছায়া →" en="Shadow X" />} value={style.shadowX} min={-0.5} max={0.5} onChange={(value) => setStyleValue("shadowX", value)} />
            <Slider label={<T bn="ছায়া ↓" en="Shadow Y" />} value={style.shadowY} min={-0.5} max={0.5} onChange={(value) => setStyleValue("shadowY", value)} />
            <Slider label={<T bn="ছায়া ঝাপসা" en="Shadow blur" />} value={style.shadowBlur} min={0} max={0.5} onChange={(value) => setStyleValue("shadowBlur", value)} />
            <button type="button" className={BUTTON} onClick={() => choosePreset("default")}><T bn="রূপ আর রং রিসেট করুন" en="Reset style and colours" /></button>
          </div>
        )}

        {panel === "rules" && (
          <div className="mt-3 flex flex-col gap-4">
            <div>
              <h3 className="mb-1 text-muted"><T bn="আপনাআপনি যাচাই" en="Checked for you" /> · {rules.filter((check) => !check.cells.length).length}/{rules.length}</h3>
              <ul className="flex flex-col gap-1">
                {rules.map((check) => (
                  <li key={check.id} className="flex items-start gap-2">
                    <span aria-hidden="true" className={check.cells.length ? "text-red-600" : "text-green-700"}>{check.cells.length ? "✗" : "✓"}</span>
                    <span><T bn={CHECK_NAMES[check.id].bn} en={CHECK_NAMES[check.id].en} />{check.cells.length > 0 && <span className="text-muted"> · {check.cells.length}</span>}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-1 text-muted"><T bn="চোখে দেখে যাচাই করুন" en="Check by eye" /> · {selfChecked.filter(Boolean).length}/{SELF_CHECKS.length}</h3>
              <ul className="flex flex-col gap-1">
                {SELF_CHECKS.map((item, index) => (
                  <li key={item.en}>
                    <label className="flex items-start gap-2">
                      <input type="checkbox" className="mt-1" checked={selfChecked[index]} onChange={(event) => setSelfChecked((current) => current.map((value, i) => (i === index ? event.target.checked : value)))} />
                      <T bn={item.bn} en={item.en} />
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {panel === "numbers" && (
          <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
            <dt className="text-muted"><T bn="গ্রিড" en="Grid" /></dt><dd className="tabular-nums">{numbers.w} × {numbers.h}</dd>
            <dt className="text-muted"><T bn="ভরা ঘর" en="Filled cells" /></dt><dd className="tabular-nums">{numbers.filled}</dd>
            <dt className="text-muted"><T bn="নুকতা" en="Dots" /></dt><dd className="tabular-nums">{numbers.dots}</dd>
            <dt className="text-muted"><T bn="আলাদা দাগ" en="Separate strokes" /></dt><dd className="tabular-nums">{numbers.strokes}</dd>
            <dt className="text-muted"><T bn="কতটা ভরা" en="Coverage" /></dt><dd className="tabular-nums">{Math.round(numbers.coverage * 100)}%</dd>
            <dt className="text-muted"><T bn="নকশার মাপ" en="Artwork" /></dt><dd className="tabular-nums">{numbers.box ? `${numbers.box.w} × ${numbers.box.h}` : "—"}</dd>
          </dl>
        )}

        {panel === "text" && (
          <div className="mt-3 flex flex-col gap-3">
            <p className="text-muted"><T bn="আরবিতে লিখুন, চৌকো কুফিতে সাজিয়ে দেখানো হবে। কয়েকটা ভার্সন থেকে পছন্দেরটা বেছে নিয়ে গ্রিডে বসান।" en="Type Arabic and it is set in square Kufic. Step through the versions, pick one, then place it on the grid." /></p>
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-1">
                {KUFIC_NAME_GROUPS.map((group) => (
                  <button key={group.id} type="button" aria-pressed={!nameQuery && nameGroup === group.id} onClick={() => { setNameGroup(group.id); setNameQuery(""); }} className={`h-7 border px-2 text-xs ${!nameQuery && nameGroup === group.id ? "border-accent bg-accent text-ground" : "border-stone-300 hover:border-accent dark:border-stone-700"}`}>
                    <T bn={group.name.bn} en={group.name.en} />
                  </button>
                ))}
              </div>
              <input type="search" value={nameQuery} onChange={(event) => setNameQuery(event.target.value)} placeholder="…" aria-label="Search names" className={`${BOX} w-full`} />
              <ul className="grid max-h-44 grid-cols-2 gap-1 overflow-y-auto">
                {names.map((name) => (
                  <li key={name.ar}>
                    <button type="button" aria-pressed={text === name.ar} onClick={() => chooseName(name.ar)} className={`flex h-full w-full flex-col items-center border px-1 py-1 text-center hover:border-accent ${text === name.ar ? "border-accent text-accent" : "border-stone-300 dark:border-stone-700"}`}>
                      <span dir="rtl" lang="ar" className="text-lg leading-snug">{name.ar}</span>
                      <span className="text-[0.7rem] leading-tight text-muted"><T bn={name.bn} en={name.en} /></span>
                    </button>
                  </li>
                ))}
                {names.length === 0 && <li className="col-span-2 text-xs text-muted"><T bn="কিছু পাওয়া যায়নি" en="Nothing found" /></li>}
              </ul>
            </div>
            <textarea
              dir="rtl"
              lang="ar"
              rows={2}
              value={text}
              onChange={(event) => { setText(event.target.value); setVersion(0); setPicks({}); setLetter(null); }}
              className={`${BOX} text-lg`}
              placeholder="محمد"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" aria-pressed={showKeys} className={`${BUTTON} ${showKeys ? ON : ""}`} onClick={() => setShowKeys(!showKeys)}><T bn="আরবি কিবোর্ড" en="Arabic keyboard" /></button>
              <label className="flex items-center gap-1"><input type="checkbox" checked={withDots} onChange={(event) => { setWithDots(event.target.checked); setVersion(0); }} /><T bn="নুকতা আর হামযাসহ" en="With dots and hamza" /></label>
            </div>
            {showKeys && (
              <div dir="rtl" className="grid grid-cols-9 gap-1">
                {KEYBOARD.map((key) => <button key={key} type="button" className="h-8 border border-stone-300 text-base hover:border-accent dark:border-stone-700" onClick={() => typed(key)}>{key}</button>)}
                <button type="button" className="col-span-5 h-8 border border-stone-300 hover:border-accent dark:border-stone-700" onClick={() => typed(" ")} aria-label="Space">␣</button>
                <button type="button" className="col-span-4 h-8 border border-stone-300 hover:border-accent dark:border-stone-700" onClick={() => { setText((now) => [...now].slice(0, -1).join("")); setVersion(0); setPicks({}); setLetter(null); }} aria-label="Backspace">⌫</button>
              </div>
            )}
            {parsed.skipped.length > 0 && <p className="text-xs text-red-600"><T bn="এগুলো বসানো যায়নি:" en="Could not set:" /> {parsed.skipped.join(" ")}</p>}
            {drawn && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <button type="button" className={BUTTON} onClick={() => step(-1)} disabled={all.length < 2} aria-label="Previous">‹</button>
                  <span className="text-muted"><T bn={`ভার্সন ${toBnDigits(current + 1)} / ${toBnDigits(all.length)}`} en={`Version ${current + 1} of ${all.length}`} /></span>
                  <button type="button" className={BUTTON} onClick={() => step(1)} disabled={all.length < 2} aria-label="Next">›</button>
                </div>
                <div className="overflow-auto border border-stone-300 p-2 dark:border-stone-700" style={{ background: transparent ? undefined : paper }} dangerouslySetInnerHTML={{ __html: renderSvg(drawn, style, { cell: 10, pad: 0, crop: true }).svg }} />
                <div>
                  <h3 className="mb-1 text-muted"><T bn="হরফের রূপ" en="Letter shapes" /></h3>
                  <div dir="rtl" className="flex flex-wrap gap-1">
                    {parsed.items.map((item, index) => (
                      <button key={index} type="button" aria-pressed={letter === index} onClick={() => setLetter(letter === index ? null : index)} className={`h-8 min-w-8 border px-2 text-lg ${letter === index ? ON : "border-stone-300 hover:border-accent dark:border-stone-700"}`}>
                        {item.text}
                        {item.variants.length > 1 && <sup className={`text-[0.6rem] ${letter === index ? "" : "text-muted"}`}><T bn={toBnDigits(item.variants.length)} en={item.variants.length} /></sup>}
                      </button>
                    ))}
                  </div>
                  {letter !== null && parsed.items[letter] && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {parsed.items[letter].variants.map((glyph, index) => (
                        <button key={index} type="button" aria-pressed={choices[letter] === index} onClick={() => setPicks((now) => ({ ...now, [letter]: index }))} className={`border p-1 ${choices[letter] === index ? ON : "border-stone-300 hover:border-accent dark:border-stone-700"}`}>
                          <GlyphThumb glyph={glyph} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {tooBig && drawn && (
                  <p className="text-xs text-red-600">
                    <T bn={`এর জন্য ${toBnDigits(drawn.w)}×${toBnDigits(drawn.h)} ঘর লাগবে, কিন্তু গ্রিডে সবচেয়ে বেশি ${toBnDigits(MAX_SIDE)}×${toBnDigits(MAX_SIDE)} ঘর ধরে। লেখা ছোটো করুন, বা কয়েক ভাগে বসান।`} en={`This needs ${drawn.w}×${drawn.h} cells, and the grid holds ${MAX_SIDE}×${MAX_SIDE} at most. Shorten the text, or set it in parts.`} />
                  </p>
                )}
                <button type="button" className={`${BUTTON} ${ON}`} onClick={useText} disabled={tooBig}><T bn="গ্রিডে বসান" en="Place on grid" /></button>
              </>
            )}
          </div>
        )}

        <div className="mt-6 border-t border-stone-200 pt-3 dark:border-stone-800">
          <h3 className="mb-2 text-muted"><T bn="সেভ করা নকশা" en="Projects" /></h3>
          <div className="flex gap-2">
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="…" className={`${BOX} min-w-0 flex-1`} aria-label="Name" />
            <button type="button" className={BUTTON} onClick={save}><T bn="সেভ করুন" en="Save" /></button>
          </div>
          {Object.keys(saved).length > 0 && (
            <ul className="mt-2 flex flex-col gap-1">
              {Object.entries(saved).sort((a, b) => b[1].updated - a[1].updated).map(([title]) => (
                <li key={title} className="flex items-center gap-2">
                  <button type="button" className="min-w-0 flex-1 truncate text-left hover:text-accent" onClick={() => open(title)}>{title}</button>
                  <button type="button" aria-label="Delete" className="text-muted hover:text-accent" onClick={() => forget(title)}>×</button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className={`${BUTTON} mt-2`} onClick={() => { commit(blank(18, 10)); setName(""); setSelection(null); }}><T bn="নতুন নকশা" en="New project" /></button>
        </div>
      </aside>
    </div>
  );
}
