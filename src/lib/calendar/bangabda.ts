/**
 * A Gregorian date in the Bengali calendar as Bangladesh keeps it (revised 2019): the year starts on 14 April, the
 * first six months have 31 days, Falgun 29 (30 in a Gregorian leap year) and the rest 30. So 16 December is 1 Poush
 * and 21 February 8 Falgun, every year. West Bengal's almanac, which follows the sun, can differ by a day or so.
 */

export const BANGLA_MONTHS = [
  { bn: "বৈশাখ", en: "Baishakh" },
  { bn: "জ্যৈষ্ঠ", en: "Jyaishtha" },
  { bn: "আষাঢ়", en: "Asharh" },
  { bn: "শ্রাবণ", en: "Shrabon" },
  { bn: "ভাদ্র", en: "Bhadro" },
  { bn: "আশ্বিন", en: "Ashwin" },
  { bn: "কার্তিক", en: "Kartik" },
  { bn: "অগ্রহায়ণ", en: "Agrahayan" },
  { bn: "পৌষ", en: "Poush" },
  { bn: "মাঘ", en: "Magh" },
  { bn: "ফাল্গুন", en: "Falgun" },
  { bn: "চৈত্র", en: "Chaitra" },
] as const;

const leap = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
const DAY = 86_400_000;

/** The Bengali year, month (0 for Baishakh) and day of a Gregorian date (month 1–12). */
export function bangabda(year: number, month: number, date: number): { year: number; month: number; date: number } {
  const startYear = month > 4 || (month === 4 && date >= 14) ? year : year - 1;
  let day = Math.round((Date.UTC(year, month - 1, date) - Date.UTC(startYear, 3, 14)) / DAY);
  // Falgun falls in the February of the year after the one the Bengali year starts in.
  const lengths = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, leap(startYear + 1) ? 30 : 29, 30];
  let index = 0;
  while (day >= lengths[index]) day -= lengths[index++];
  return { year: startYear - 593, month: index, date: day + 1 };
}
