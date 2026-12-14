/**
 * The Unicode section's words, in data/unicode-labels.json: every label and short text its pages show, in
 * Bengali and English, and for the terms, a description the guide shows. To change a translation, change it there.
 */
import labels from "../../../data/unicode-labels.json" with { type: "json" };

export interface Label {
  bn: string;
  en: string;
  about?: { bn: string; en: string };
}

export const UL = labels;

/** A label with its {placeholders} filled in, in both languages. */
export function fill(label: Label, values: Record<string, string | number>): { bn: string; en: string } {
  const put = (text: string) => text.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
  return { bn: put(label.bn), en: put(label.en) };
}

/** The label in one language, filled in. */
export function say(label: Label, lang: "bn" | "en", values: Record<string, string | number> = {}): string {
  return fill(label, values)[lang];
}
