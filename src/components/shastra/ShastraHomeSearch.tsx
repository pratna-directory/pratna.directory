"use client";

import { useState } from "react";
import FilterSelect from "@/components/search/FilterSelect";
import SeeAll from "@/components/search/SeeAll";
import { GROUP_CODES, LANG_CODES, PART_CODES, WORK_CODES } from "@/lib/shastra/search-codes";
import ShastraSearchBar from "./ShastraSearchBar";

const toOption = (each: { code: string; bn: string; en: string }) => ({ value: each.code, bn: each.bn, en: each.en });

/** The books, then the groups of them and the texts within them, as one menu. */
const BOOKS = [...WORK_CODES, ...GROUP_CODES, ...PART_CODES].map(toOption);
const LANGUAGES = LANG_CODES.map(toOption);
const KINDS = [
  { value: "orig", bn: "মূল পাঠ", en: "Original" },
  { value: "trans", bn: "অনুবাদ", en: "Translations" },
];

/**
 * The homepage's search in প্রত্নশাস্ত্র's face: its bar, which goes to the search page, and under it, as প্রত্নকোষ
 * has its filters, menus for a book, a language and the original or translations, which add their codes to the
 * search, and, on the homepage (`browse`), the way to the library.
 */
export default function ShastraHomeSearch({ className = "", browse = false }: { className?: string; browse?: boolean }) {
  const [book, setBook] = useState("");
  const [language, setLanguage] = useState("");
  const [kind, setKind] = useState("");
  return (
    <>
      <div className={`w-full max-w-xl ${className}`}>
        <ShastraSearchBar large extra={[book, language, kind].filter(Boolean)} />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2 text-xs text-stone-600 dark:text-stone-400">
        <FilterSelect label={{ value: "", bn: "গ্রন্থ", en: "Book" }} value={book} onChange={setBook} options={BOOKS} />
        <FilterSelect label={{ value: "", bn: "ভাষা", en: "Language" }} value={language} onChange={setLanguage} options={LANGUAGES} />
        <FilterSelect label={{ value: "", bn: "পাঠ", en: "Text" }} value={kind} onChange={setKind} options={KINDS} />
      </div>
      {browse && <SeeAll href="/shastra" bn="সব গ্রন্থ দেখুন" en="See all texts" />}
    </>
  );
}
