"use client";

import { useLang } from "@/components/i18n/LanguageProvider";
import type { LabeledOption } from "@/lib/search";

/** The look of the row of filters under a homepage search bar: plain words that underline when set. */
export const FILTER_CONTROL = "h-9 px-1 hover:text-accent sm:h-7";
export const FILTER_ACTIVE = "text-accent underline underline-offset-4";

/** A filter under a homepage search bar: a menu that reads as its label until something is chosen. */
export default function FilterSelect({
  label,
  value,
  onChange,
  options,
  isEmpty,
}: {
  label: LabeledOption;
  value: string;
  onChange: (value: string) => void;
  options: LabeledOption[];
  isEmpty?: (value: string) => boolean;
}) {
  const { lang } = useLang();
  return (
    <select
      aria-label={label[lang]}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={`${FILTER_CONTROL} cursor-pointer bg-transparent [field-sizing:content] ${
        value ? FILTER_ACTIVE : ""
      }`}
    >
      <option value="">{label[lang]}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value} disabled={isEmpty?.(option.value)}>
          {option[lang]}
        </option>
      ))}
    </select>
  );
}

