import { Resvg } from "@resvg/resvg-js";

/**
 * An SVG card as PNG. The cards hold no text, only outlines: their text is shaped by HarfBuzz first (see
 * ./text.ts), since resvg's own text layout misplaces Bengali vowel signs. So resvg needs no fonts, and an
 * image looks the same wherever it's built.
 */
export function renderPng(svg: string): Uint8Array {
  const png = new Resvg(svg, { font: { loadSystemFonts: false }, fitTo: { mode: "original" } }).render().asPng();
  return new Uint8Array(png);
}

export const pngResponse = (svg: string) =>
  new Response(renderPng(svg) as BodyInit, { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" } });
