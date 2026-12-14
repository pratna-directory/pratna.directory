import React from "react";
import { getScriptProfile } from "@/lib/scripts/registry";
import { fontLanguageOverride } from "@/lib/scripts/hyperglot";
import { ON_DEMAND_FONTS, onDemandFontStack, onDemandStylesheetUrl } from "@/lib/fonts/onDemand";
import EgyptianText from "./EgyptianText";
import { ISO15924ScriptCode, ISO639LanguageCode } from "@/types/pratnakosha";

export interface ScriptTextProps {
  text: string;
  lang?: ISO639LanguageCode;
  script?: ISO15924ScriptCode;
  transliteration?: string;
  showTransliteration?: boolean;
  className?: string;
  as?: "span" | "p" | "div" | "h1" | "h2" | "h3" | "h4";
  size?: "xs" | "sm" | "base" | "lg" | "xl" | "2xl" | "3xl" | "4xl" | "5xl" | "6xl";
  mdc?: string; // Optional Manuel de Codage string for Egyptian Hieroglyphs
  gardinerCodes?: string[];
}

const SIZE_CLASSES = {
  xs: "text-xs",
  sm: "text-sm",
  base: "text-base",
  lg: "text-lg",
  xl: "text-xl",
  "2xl": "text-2xl",
  "3xl": "text-3xl",
  "4xl": "text-4xl",
  "5xl": "text-5xl",
  "6xl": "text-6xl",
};

export const ScriptText: React.FC<ScriptTextProps> = ({
  text,
  lang,
  script,
  transliteration,
  showTransliteration = false,
  className = "",
  as: Component = "span",
  size = "base",
  mdc,
  gardinerCodes,
}) => {
  const profile = getScriptProfile(script, lang);
  const isRtl = profile.direction === "rtl";
  const onDemand = ON_DEMAND_FONTS[profile.code];
  const shownLang = onDemand?.lang ?? lang;

  // Build inline styles for vertical rhythm protection, specifically for Nastaliq and vocalized Naskh
  const inlineStyles: React.CSSProperties = {
    lineHeight: profile.lineHeight,
    paddingBlock: profile.paddingBlock || undefined,
    fontFeatureSettings: profile.openTypeFeatures,
    fontFamily: onDemand ? onDemandFontStack(onDemand) : undefined,
    fontLanguageOverride: fontLanguageOverride(lang, shownLang),
  };

  return (
    <Component
      className={`inline-flex items-baseline gap-1.5 flex-wrap ${className}`}
    >
      {/* React hoists this to <head> and dedupes it across every use on the page. */}
      {onDemand && (
        <link rel="stylesheet" href={onDemandStylesheetUrl(onDemand.family)} precedence="default" />
      )}
      <bdi
        dir={isRtl ? "rtl" : "ltr"}
        lang={shownLang}
        className={`${profile.cssClass} ${profile.vertical ? "script-vertical" : ""} ${SIZE_CLASSES[size]}`}
        style={inlineStyles}
        title={transliteration ? `IAST/Translit: ${transliteration}` : undefined}
      >
        {profile.code === "Egyp" ? (
          <EgyptianText text={text} mdc={mdc} />
        ) : profile.vertical ? (
          // Vertical scripts draw small next to horizontal text at the same size.
          <span className="text-[1.6em]">{text}</span>
        ) : (
          text
        )}
      </bdi>

      {/* Optional Gardiner/MdC badge for Egyptian Hieroglyphs */}
      {script === "Egyp" && (mdc || gardinerCodes) && (
        <span
          className="text-xs font-mono text-muted border border-stone-300 dark:border-stone-700 px-1 py-0.5 select-all self-center"
        >
          {mdc ? `MdC: ${mdc}` : (gardinerCodes?.join("-") || "")}
        </span>
      )}

      {/* Transliteration gloss if requested */}
      {showTransliteration && transliteration && (
        <span
          className="font-editorial italic text-stone-600 dark:text-stone-400 text-sm ml-1 select-text"
          title="Transliteration"
        >
          ({transliteration})
        </span>
      )}
    </Component>
  );
};

export default ScriptText;
