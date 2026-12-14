import { NextResponse } from "next/server";
import { CALLIGRAPHY_FONTS, fontById } from "@/lib/calligraphy/fonts";
import { infoOf, shapeText } from "@/lib/calligraphy/shape";

export const runtime = "nodejs";

const COLOR = /^#[0-9a-fA-F]{3,8}$/;

/**
 * Arabic text shaped by HarfBuzz and returned as an SVG of outlines, with the font's own features. HarfBuzz's
 * WebAssembly runs on the server (see next.config.ts), as it does for the link-preview images.
 */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const fontId = q.get("font") ?? CALLIGRAPHY_FONTS[0].id;
  if (!fontById(fontId)) return NextResponse.json({ error: "font" }, { status: 400 });
  const text = (q.get("text") ?? "").slice(0, 500);
  const color = q.get("color") ?? "#000000";
  const background = q.get("bg") ?? undefined;
  if (!COLOR.test(color) || (background && !COLOR.test(background))) return NextResponse.json({ error: "color" }, { status: 400 });
  // Sent (even empty) it is exactly what was chosen; left out, the font's own starting choices apply.
  const features = q.has("features") ? (q.get("features") ?? "").split(",").filter((feature) => /^[a-zA-Z0-9]{4}(=\d)?$/.test(feature)) : undefined;
  const align = q.get("align");
  const size = Math.min(300, Math.max(16, Number(q.get("size")) || 100));
  // AAT features as type:selector pairs.
  const aat = (q.get("aat") ?? "")
    .split(",")
    .map((pair) => pair.split(":").map(Number))
    .filter((pair): pair is [number, number] => pair.length === 2 && pair.every(Number.isInteger));
  const info = await infoOf(fontId);
  if (!text.trim()) return NextResponse.json({ svg: "", width: 0, height: 0, info });
  const shaped = await shapeText({
    text,
    fontId,
    size,
    color,
    background,
    features,
    aat,
    tashkeel: q.get("tashkeel") !== "0",
    align: align === "start" || align === "end" ? align : "middle",
  });
  return NextResponse.json({ svg: shaped.svg, width: shaped.width, height: shaped.height, info });
}
