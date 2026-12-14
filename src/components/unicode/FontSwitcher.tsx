"use client";

import { UL } from "@/lib/unicode/labels";
import L from "./L";
import { useLang } from "@/components/i18n/LanguageProvider";
import { FONT_MODES, type FontMode } from "@/lib/unicode/fontModes";
import { useUnicodeFont } from "./useUnicodeFont";

const GROUPS = [
  { id: "noto", label: UL.fonts.group_noto },
  { id: "unifont", label: UL.fonts.group_unifont },
  { id: "other", label: UL.fonts.group_other },
] as const;

/** Picks the font the Unicode pages draw characters in. */
export default function FontSwitcher({ className = "" }: { className?: string }) {
  const { lang } = useLang();
  const [mode, setMode] = useUnicodeFont();
  const label = (each: (typeof FONT_MODES)[number]) => (lang === "bn" ? each.bn : each.en);
  return (
    <label className={`flex min-w-0 items-center gap-1.5 text-sm ${className}`}>
      <span className="text-muted">
        <L of={UL.fonts.label} />
      </span>
      <select
        className="h-8 min-w-0 max-w-full flex-1 border border-stone-300 bg-[var(--color-ground)] px-1.5 text-sm focus:border-accent dark:border-stone-700 sm:flex-none"
        value={mode.id}
        onChange={(event) => setMode(event.target.value as FontMode)}
      >
        <option value="site">{label(FONT_MODES[0])}</option>
        {GROUPS.map((group) => (
          <optgroup key={group.id} label={lang === "bn" ? group.label.bn : group.label.en}>
            {FONT_MODES.filter((each) => each.group === group.id).map((each) => (
              <option key={each.id} value={each.id}>
                {label(each)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
