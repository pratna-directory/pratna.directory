"use client";

import type { ReactNode } from "react";
import { ON_DEMAND_FONTS, onDemandFontStack, onDemandStylesheetUrl } from "@/lib/fonts/onDemand";
import { fontFor } from "@/lib/unicode/fontModes";
import { useUnicodeFont } from "./useUnicodeFont";

/**
 * Sets a Han font for everything inside, once, instead of per character: a radical's grid can hold
 * thousands of them. Simplified and traditional Chinese and Japanese draw some characters differently.
 * A font the reader picked on the Unicode pages takes over.
 */
export default function HanFont({
  script,
  children,
  className = "",
}: {
  script: "Hans" | "Hant" | "Jpan";
  children: ReactNode;
  className?: string;
}) {
  const [mode] = useUnicodeFont();
  const picked = fontFor(mode, script);
  const font = ON_DEMAND_FONTS[script];
  const stylesheet = picked ? picked.stylesheet : onDemandStylesheetUrl(font.family);
  return (
    <div lang={picked?.lang ?? font.lang} style={{ fontFamily: picked?.family ?? onDemandFontStack(font) }} className={className}>
      {stylesheet && <link rel="stylesheet" href={stylesheet} precedence="default" />}
      {children}
    </div>
  );
}
