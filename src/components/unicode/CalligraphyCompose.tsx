"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import T from "@/components/i18n/T";
import { useLang } from "@/components/i18n/LanguageProvider";
import { reduceHistory, type History } from "@/lib/calligraphy/history";
import { toBnDigits } from "@/lib/format";

interface Group {
  id: string;
  name: { ar: string; en: string; bn: string; letters: string };
  kind: "marks" | "letter" | "ligature";
  count: number;
}

interface Glyph {
  id: number;
  d: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface GroupData {
  upem: number;
  glyphs: Glyph[];
}

/** A glyph set on the canvas. (x, y) is the centre of its box; size is the em in canvas units. */
interface Layer {
  id: number;
  glyph: Glyph;
  upem: number;
  x: number;
  y: number;
  size: number;
  rotate: number;
  flip: boolean;
  color: string;
}

const W = 1000;
const H = 600;
const BOX = "border border-stone-300 bg-transparent px-2 py-1 outline-none focus:border-accent dark:border-stone-700";
const BUTTON = "inline-flex h-8 items-center border border-stone-300 px-3 text-sm hover:border-accent hover:text-accent disabled:opacity-40 dark:border-stone-700";

const round = (value: number) => Math.round(value * 100) / 100;

/** A layer's outline placed on the canvas: about its box's centre, turned, then moved. */
function transformOf(layer: Layer) {
  const k = layer.size / layer.upem;
  const cx = layer.glyph.x + layer.glyph.width / 2;
  const cy = layer.glyph.y + layer.glyph.height / 2;
  return `translate(${round(layer.x)} ${round(layer.y)}) rotate(${round(layer.rotate)}) scale(${layer.flip ? -k : k} ${-k}) translate(${-cx} ${-cy})`;
}

function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A panel composed glyph by glyph from Thuluth's hand-set bank. */
export default function CalligraphyCompose() {
  const { lang } = useLang();
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupId, setGroupId] = useState("ba-ta-tha");
  const [data, setData] = useState<GroupData | null>(null);
  const loaded = useRef(new Map<string, GroupData>());
  const [{ layers, past, future }, dispatch] = useReducer(reduceHistory<Layer>, { layers: [], past: [], future: [], key: "", at: 0 } satisfies History<Layer>);
  const [selected, setSelected] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [paper, setPaper] = useState("#ffffff");
  const [transparent, setTransparent] = useState(false);
  const [ink, setInk] = useState("#000000");
  const next = useRef(1);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: number; dx: number; dy: number; before: Layer[] } | null>(null);

  useEffect(() => {
    fetch("/api/lipi/calligraphy/bank")
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((body: { groups: Group[] }) => setGroups(body.groups))
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    const known = loaded.current.get(groupId);
    if (known) return setData(known);
    let current = true;
    setData(null);
    setFailed(false);
    fetch(`/api/lipi/calligraphy/bank?group=${groupId}`)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((body: GroupData) => {
        loaded.current.set(groupId, body);
        if (current) setData(body);
      })
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [groupId]);

  /** Changes the layers, remembering the way back; edits with the same key in quick succession (a slider) are one step. */
  const commit = useCallback((change: (layers: Layer[]) => Layer[], key = "") => dispatch({ type: "commit", change, key, now: Date.now() }), []);
  const undo = useCallback(() => dispatch({ type: "undo" }), []);
  const redo = useCallback(() => dispatch({ type: "redo" }), []);

  const place = (glyph: Glyph) => {
    if (!data) return;
    const id = next.current++;
    // Each new glyph lands a little off the last, so a row of them can be told apart.
    const offset = (layers.length % 8) * 24;
    commit((current) => [...current, { id, glyph, upem: data.upem, x: W / 2 + offset - 84, y: H / 2 + offset - 84, size: 260, rotate: 0, flip: false, color: ink }]);
    setSelected(id);
  };

  const patch = (id: number, change: Partial<Layer>, key = "") => commit((current) => current.map((layer) => (layer.id === id ? { ...layer, ...change } : layer)), key);
  const chosen = layers.find((layer) => layer.id === selected);

  const remove = useCallback(() => {
    if (selected === null) return;
    commit((current) => current.filter((layer) => layer.id !== selected));
    setSelected(null);
  }, [selected, commit]);

  const duplicate = () => {
    if (!chosen) return;
    const id = next.current++;
    commit((current) => [...current, { ...chosen, id, x: chosen.x + 30, y: chosen.y + 30 }]);
    setSelected(id);
  };

  const move = (id: number, to: "front" | "back") =>
    commit((current) => {
      const layer = current.find((candidate) => candidate.id === id);
      if (!layer) return current;
      const rest = current.filter((candidate) => candidate.id !== id);
      return to === "front" ? [...rest, layer] : [layer, ...rest];
    });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (/INPUT|TEXTAREA|SELECT/.test(target.tagName)) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
      } else if ((event.key === "Delete" || event.key === "Backspace") && selected !== null) {
        event.preventDefault();
        remove();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, remove, selected]);

  /** A pointer's place on the canvas, in canvas units. */
  const toCanvas = (event: { clientX: number; clientY: number }) => {
    const svg = svgRef.current!;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const mapped = point.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: mapped.x, y: mapped.y };
  };

  const startDrag = (event: ReactPointerEvent<SVGGElement>, layer: Layer) => {
    event.stopPropagation();
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    const at = toCanvas(event);
    drag.current = { id: layer.id, dx: layer.x - at.x, dy: layer.y - at.y, before: layers };
    setSelected(layer.id);
  };

  const onDrag = (event: ReactPointerEvent<SVGGElement>) => {
    const state = drag.current;
    if (!state) return;
    const at = toCanvas(event);
    dispatch({ type: "drag", id: state.id, x: at.x + state.dx, y: at.y + state.dy });
  };

  const endDrag = () => {
    const state = drag.current;
    drag.current = null;
    if (state) dispatch({ type: "endDrag", before: state.before });
  };

  const svgText = useMemo(
    () => () =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${transparent ? "" : `<rect width="${W}" height="${H}" fill="${paper}"/>`}${layers
        .map((layer) => `<path transform="${transformOf(layer)}" fill="${layer.color}" d="${layer.glyph.d}"/>`)
        .join("")}</svg>`,
    [layers, paper, transparent],
  );

  const savePng = () => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = W * 2;
      canvas.height = H * 2;
      canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => blob && download("calligraphy-panel.png", blob));
    };
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText())}`;
  };

  const groupName = (group: Group) => (lang === "bn" ? group.name.bn : group.name.en);

  return (
    <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
      <div className="min-w-0">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted"><T bn="হরফ" en="Letter" /></span>
          <select value={groupId} onChange={(event) => setGroupId(event.target.value)} className={BOX}>
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name.letters || group.name.ar} · {groupName(group)} ({lang === "bn" ? toBnDigits(group.count) : group.count})
              </option>
            ))}
          </select>
        </label>
        <ul className="mt-3 grid max-h-[28rem] grid-cols-4 gap-1 overflow-y-auto border border-stone-300 p-1 dark:border-stone-700" aria-label="Glyphs">
          {data?.glyphs.map((glyph) => {
            const size = Math.max(1400, Math.max(glyph.width, glyph.height) * 1.15);
            const box = `${glyph.x + glyph.width / 2 - size / 2} ${-(glyph.y + glyph.height / 2) - size / 2} ${size} ${size}`;
            return (
              <li key={glyph.id}>
                <button type="button" onClick={() => place(glyph)} title={`#${glyph.id}`} className="block aspect-square w-full border border-transparent text-ink hover:border-accent hover:text-accent">
                  <svg viewBox={box} className="h-full w-full" fill="currentColor">
                    <path transform="scale(1 -1)" d={glyph.d} />
                  </svg>
                </button>
              </li>
            );
          })}
          {!data && <li className="col-span-4 p-4 text-center text-muted">{failed ? <T bn="লোড হলো না। পরে আবার চেষ্টা করুন।" en="Couldn't load. Try again later." /> : "…"}</li>}
        </ul>
        <p className="mt-2 text-xs text-muted"><T bn="একটা রূপে ক্লিক করলে সেটা ক্যানভাসে বসবে।" en="Click a form to set it on the canvas." /></p>
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button type="button" className={BUTTON} onClick={undo} disabled={!past.length}><T bn="আনডু" en="Undo" /></button>
          <button type="button" className={BUTTON} onClick={redo} disabled={!future.length}><T bn="রিডু" en="Redo" /></button>
          <label className="ml-2 flex items-center gap-2"><T bn="কালি" en="Ink" /><input type="color" value={ink} onChange={(event) => setInk(event.target.value)} /></label>
          <label className="flex items-center gap-2"><T bn="কাগজ" en="Paper" /><input type="color" value={paper} disabled={transparent} onChange={(event) => setPaper(event.target.value)} /></label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={transparent} onChange={(event) => setTransparent(event.target.checked)} /><T bn="স্বচ্ছ" en="Transparent" /></label>
        </div>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="mt-3 w-full touch-none border border-stone-300 dark:border-stone-700"
          style={{ background: transparent ? "repeating-conic-gradient(#8881 0 25%, transparent 0 50%) 0 0 / 16px 16px" : paper }}
          onPointerDown={() => setSelected(null)}
        >
          {layers.map((layer) => (
            <g key={layer.id} onPointerDown={(event) => startDrag(event, layer)} onPointerMove={onDrag} onPointerUp={endDrag} onPointerCancel={endDrag} className="cursor-move">
              <path transform={transformOf(layer)} fill={layer.color} d={layer.glyph.d} />
              {layer.id === selected && (
                <rect
                  transform={`translate(${round(layer.x)} ${round(layer.y)}) rotate(${round(layer.rotate)})`}
                  x={(-layer.glyph.width / 2) * (layer.size / layer.upem) - 6}
                  y={(-layer.glyph.height / 2) * (layer.size / layer.upem) - 6}
                  width={layer.glyph.width * (layer.size / layer.upem) + 12}
                  height={layer.glyph.height * (layer.size / layer.upem) + 12}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  pointerEvents="none"
                />
              )}
            </g>
          ))}
        </svg>

        {chosen ? (
          <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-muted"><T bn="আকার" en="Size" /> · {lang === "bn" ? toBnDigits(Math.round(chosen.size)) : Math.round(chosen.size)}</span>
              <input type="range" min={40} max={900} value={chosen.size} onChange={(event) => patch(chosen.id, { size: Number(event.target.value) }, `size${chosen.id}`)} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-muted"><T bn="ঘোরানো" en="Turn" /> · {lang === "bn" ? toBnDigits(Math.round(chosen.rotate)) : Math.round(chosen.rotate)}°</span>
              <input type="range" min={-180} max={180} value={chosen.rotate} onChange={(event) => patch(chosen.id, { rotate: Number(event.target.value) }, `turn${chosen.id}`)} />
            </label>
            <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
              <label className="flex items-center gap-2"><T bn="রং" en="Colour" /><input type="color" value={chosen.color} onChange={(event) => patch(chosen.id, { color: event.target.value }, `color${chosen.id}`)} /></label>
              <button type="button" className={BUTTON} onClick={() => patch(chosen.id, { flip: !chosen.flip })}><T bn="উল্টে দিন" en="Flip" /></button>
              <button type="button" className={BUTTON} onClick={duplicate}><T bn="ডুপ্লিকেট" en="Duplicate" /></button>
              <button type="button" className={BUTTON} onClick={() => move(chosen.id, "front")}><T bn="সামনে আনুন" en="Forward" /></button>
              <button type="button" className={BUTTON} onClick={() => move(chosen.id, "back")}><T bn="পেছনে পাঠান" en="Back" /></button>
              <button type="button" className={BUTTON} onClick={remove}><T bn="মুছুন" en="Delete" /></button>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted"><T bn="ক্যানভাসে কোনো হরফে ক্লিক করুন। এখানে তার আকার, ঘোরানো আর রং বদলানো যাবে।" en="Select a glyph on the canvas to size, turn and colour it." /></p>
        )}

        <div className="mt-3 flex gap-2">
          <button type="button" className={BUTTON} disabled={!layers.length} onClick={() => download("calligraphy-panel.svg", new Blob([svgText()], { type: "image/svg+xml" }))}>SVG</button>
          <button type="button" className={BUTTON} disabled={!layers.length} onClick={savePng}>PNG</button>
          <button type="button" className={BUTTON} disabled={!layers.length} onClick={() => { commit(() => []); setSelected(null); }}><T bn="সব মুছুন" en="Clear" /></button>
        </div>
      </div>
    </div>
  );
}
