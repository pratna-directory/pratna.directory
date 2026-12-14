"use client";

import { useEffect, useState } from "react";
import T from "@/components/i18n/T";
import { useLang } from "@/components/i18n/LanguageProvider";
import { CALLIGRAPHY_FONTS, fontById } from "@/lib/calligraphy/fonts";
import { toBnDigits } from "@/lib/format";

const BOX = "border border-stone-300 bg-transparent px-2 py-1 outline-none focus:border-accent dark:border-stone-700";
const BUTTON = "inline-flex h-8 items-center border border-stone-300 px-3 text-sm hover:border-accent hover:text-accent disabled:opacity-40 dark:border-stone-700";

/** What each OpenType feature does, for the ones these fonts have. The rest show as their tag. */
const FEATURE_NAMES: Record<string, { bn: string; en: string }> = {
  liga: { bn: "লিগেচার", en: "Ligatures" },
  init: { bn: "শুরুর রূপ", en: "Initial forms" },
  medi: { bn: "মাঝের রূপ", en: "Medial forms" },
  fina: { bn: "শেষের রূপ", en: "Final forms" },
  ccmp: { bn: "চিহ্ন জোড়া", en: "Composition" },
  mark: { bn: "চিহ্নের জায়গা", en: "Mark placement" },
  isol: { bn: "একা হরফের রূপ", en: "Isolated forms" },
  curs: { bn: "হরফের জোড়", en: "Cursive joining" },
  calt: { bn: "আশপাশ দেখে রূপ বদল", en: "Contextual alternates" },
  cswh: { bn: "সোয়াশ (টানা লেজ)", en: "Contextual swashes" },
  rlig: { bn: "জরুরি লিগেচার", en: "Required ligatures" },
  kern: { bn: "হরফের ফাঁক", en: "Kerning" },
  dist: { bn: "ফাঁক ঠিক করা", en: "Distances" },
  mkmk: { bn: "চিহ্নের ওপর চিহ্ন", en: "Mark to mark" },
  locl: { bn: "ভাষার নিজের রূপ", en: "Localized forms" },
  aalt: { bn: "সব বিকল্প", en: "All alternates" },
  ordn: { bn: "ক্রমিক সংখ্যা", en: "Ordinals" },
};

interface AatFeature {
  name: string;
  type: number;
  exclusive: boolean;
  settings: Array<{ name: string; value: number; selected: boolean }>;
}

type FontInfo = { kind: "ot"; features: string[] } | { kind: "aat"; features: AatFeature[] };

interface Result {
  svg: string;
  width: number;
  height: number;
  info: FontInfo;
}

function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Arabic set in a chosen font, shaped on the server, with the font's features as switches. */
export default function CalligraphyTool() {
  const { lang } = useLang();
  const [text, setText] = useState("بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ");
  const [font, setFont] = useState(CALLIGRAPHY_FONTS[0].id);
  const [off, setOff] = useState<string[]>([]);
  // AAT choices that differ from the font's defaults: an exclusive feature's selector by its type, and a setting switched on or off by "type:selector".
  const [aat, setAat] = useState<Record<string, number | boolean>>({});
  const [tashkeel, setTashkeel] = useState(true);
  const [size, setSize] = useState(100);
  const [color, setColor] = useState("#000000");
  const [background, setBackground] = useState("#ffffff");
  const [transparent, setTransparent] = useState(true);
  const [result, setResult] = useState<Result | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams({ text, font, size: String(size), color, tashkeel: tashkeel ? "1" : "0" });
    if (!transparent) params.set("bg", background);
    // Always sent, even empty: a font that starts with a feature off must not turn it off again once it is switched on.
    params.set("features", off.map((tag) => `${tag}=0`).join(","));
    const runs = Object.entries(aat).map(([key, value]) => {
      const [type, selector] = key.split(":").map(Number);
      // An exclusive feature takes the selector chosen; a switch is on at its selector and off at the next one.
      return typeof value === "number" ? `${type}:${value}` : `${type}:${value ? selector : selector + 1}`;
    });
    if (runs.length) params.set("aat", runs.join(","));
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/lipi/calligraphy?${params}`, { signal: controller.signal })
        .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
        .then((data: Result) => {
          setResult(data);
          setFailed(false);
        })
        .catch((error) => {
          if (error.name !== "AbortError") setFailed(true);
        });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text, font, size, color, background, transparent, tashkeel, off, aat]);

  const savePng = () => {
    if (!result?.svg) return;
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = result.width * 2;
      canvas.height = result.height * 2;
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => blob && download("calligraphy.png", blob));
    };
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(result.svg)}`;
  };

  const info = result?.info;
  const features = (info?.kind === "ot" ? info.features : []).filter((tag) => !/^zz\d+$/.test(tag));
  const aatFeatures = info?.kind === "aat" ? info.features : [];
  const toggle = (tag: string) => setOff((current) => (current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag]));

  return (
    <div className="grid gap-6 md:grid-cols-[18rem_1fr]">
      <div className="flex flex-col gap-4 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-muted"><T bn="লেখা" en="Text" /></span>
          <textarea dir="rtl" lang="ar" rows={4} value={text} onChange={(event) => setText(event.target.value)} className={`${BOX} text-lg`} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted"><T bn="ফন্ট" en="Font" /></span>
          <select value={font} onChange={(event) => { setFont(event.target.value); setOff(fontById(event.target.value)?.defaultOff ?? []); setAat({}); }} className={BOX}>
            {CALLIGRAPHY_FONTS.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name.ar} · {lang === "bn" ? entry.name.bn : entry.name.en}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={tashkeel} onChange={(event) => setTashkeel(event.target.checked)} />
          <T bn="হরকত দেখান" en="Keep the vowel marks" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted"><T bn="আকার" en="Size" /> · {lang === "bn" ? toBnDigits(size) : size}</span>
          <input type="range" min={30} max={200} value={size} onChange={(event) => setSize(Number(event.target.value))} />
        </label>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2"><T bn="কালি" en="Ink" /><input type="color" value={color} onChange={(event) => setColor(event.target.value)} /></label>
          <label className="flex items-center gap-2"><T bn="কাগজ" en="Paper" /><input type="color" value={background} disabled={transparent} onChange={(event) => setBackground(event.target.value)} /></label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={transparent} onChange={(event) => setTransparent(event.target.checked)} /><T bn="স্বচ্ছ" en="Transparent" /></label>
        </div>
        {aatFeatures.map((feature) => {
          const chosen = (aat[String(feature.type)] as number | undefined) ?? feature.settings.find((setting) => setting.selected)?.value ?? feature.settings[0].value;
          return feature.exclusive ? (
            <label key={feature.type} className="flex flex-col gap-1">
              <span className="text-muted">{feature.name}</span>
              <select value={chosen} onChange={(event) => setAat((current) => ({ ...current, [feature.type]: Number(event.target.value) }))} className={BOX}>
                {feature.settings.map((setting) => (
                  <option key={setting.value} value={setting.value}>
                    {setting.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <fieldset key={feature.type} className="flex flex-col gap-1">
              <legend className="mb-1 text-muted">{feature.name}</legend>
              {feature.settings.map((setting) => {
                const key = `${feature.type}:${setting.value}`;
                const on = typeof aat[key] === "boolean" ? (aat[key] as boolean) : setting.selected;
                return (
                  <label key={key} className="flex items-center gap-2">
                    <input type="checkbox" checked={on} onChange={() => setAat((current) => ({ ...current, [key]: !on }))} />
                    {setting.name}
                  </label>
                );
              })}
            </fieldset>
          );
        })}
        {features.length > 0 && (
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-muted"><T bn="ফন্টের ফিচার" en="Font features" /></legend>
            {features.map((tag) => (
              <label key={tag} className="flex items-center gap-2">
                <input type="checkbox" checked={!off.includes(tag)} onChange={() => toggle(tag)} />
                <span>{FEATURE_NAMES[tag] ? <T bn={FEATURE_NAMES[tag].bn} en={FEATURE_NAMES[tag].en} /> : null}</span>
                <code className="text-xs text-muted">{tag}</code>
              </label>
            ))}
          </fieldset>
        )}
      </div>
      <div className="min-w-0">
        <div className="flex min-h-48 items-center justify-center overflow-auto border border-stone-300 bg-[repeating-conic-gradient(#8881_0_25%,transparent_0_50%)] bg-[length:16px_16px] p-2 dark:border-stone-700">
          {failed ? (
            <p className="text-muted"><T bn="তৈরি করা গেল না। পরে আবার চেষ্টা করুন।" en="Couldn't draw it. Try again later." /></p>
          ) : result?.svg ? (
            // The SVG comes from our own route, which writes it from outlines and escaped colours only.
            <div className="flex w-full min-w-0 justify-center [&>svg]:h-auto [&>svg]:max-w-full" dangerouslySetInnerHTML={{ __html: result.svg }} />
          ) : null}
        </div>
        <div className="mt-3 flex gap-2">
          <button type="button" className={BUTTON} disabled={!result?.svg} onClick={() => result && download("calligraphy.svg", new Blob([result.svg], { type: "image/svg+xml" }))}>SVG</button>
          <button type="button" className={BUTTON} disabled={!result?.svg} onClick={savePng}>PNG</button>
        </div>
      </div>
    </div>
  );
}
