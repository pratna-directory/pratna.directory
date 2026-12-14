"use client";

import { useCallback } from "react";
import T from "@/components/i18n/T";
import { useLang } from "@/components/i18n/LanguageProvider";
import { fill, say, type Label } from "@/lib/unicode/labels";

type Values = Record<string, string | number>;

/** A label from data/unicode-labels.json, in the reader's language, with any {placeholders} filled in. */
export default function L({ of, values }: { of: Label; values?: Values }) {
  const { bn, en } = values ? fill(of, values) : of;
  return <T bn={bn} en={en} />;
}

/** The same as text, for attributes such as a placeholder or an aria-label. */
export function useSay() {
  const { lang } = useLang();
  return useCallback((label: Label, values?: Values) => say(label, lang, values), [lang]);
}
