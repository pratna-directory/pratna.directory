/**
 * A Gregorian date in the Hijri calendar. Unlike the Hebrew calendar it isn't settled by arithmetic: a month starts
 * when the new crescent is seen, so countries differ by a day or two, and the tabular, Umm al-Qura and astronomical
 * reckonings each give their own date. Bangladesh's month follows its own moon-sighting committee, which usually
 * sees it a day after Saudi Arabia, whose Umm al-Qura calendar the runtime's Intl has. So this is Umm al-Qura's date,
 * moved back by BANGLADESH_DAYS_BEHIND: right on most days, and a day off now and then, until someone changes the
 * number to follow the committee's announcement.
 */

/** How many days Bangladesh's Hijri date runs behind Umm al-Qura's: usually 1, sometimes 0. */
export const BANGLADESH_DAYS_BEHIND = 1;

export const HIJRI_MONTHS = [
  { bn: "মহররম", en: "Muharram" },
  { bn: "সফর", en: "Safar" },
  { bn: "রবিউল আউয়াল", en: "Rabiʿ al-Awwal" },
  { bn: "রবিউস সানি", en: "Rabiʿ al-Thani" },
  { bn: "জমাদিউল আউয়াল", en: "Jumada al-Ula" },
  { bn: "জমাদিউস সানি", en: "Jumada al-Akhirah" },
  { bn: "রজব", en: "Rajab" },
  { bn: "শাবান", en: "Shaʿban" },
  { bn: "রমজান", en: "Ramadan" },
  { bn: "শাওয়াল", en: "Shawwal" },
  { bn: "জিলকদ", en: "Dhu al-Qaʿdah" },
  { bn: "জিলহজ", en: "Dhu al-Hijjah" },
] as const;

const FORMAT = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { timeZone: "UTC", day: "numeric", month: "numeric", year: "numeric" });

/** The Hijri year, month (0 for Muharram) and day of a Gregorian date (month 1–12), as Bangladesh usually has it. */
export function hijriDate(year: number, month: number, date: number, behind = BANGLADESH_DAYS_BEHIND): { year: number; month: number; date: number } {
  const parts = Object.fromEntries(
    FORMAT.formatToParts(new Date(Date.UTC(year, month - 1, date - behind, 12))).map(({ type, value }) => [type, value])
  );
  return { year: Number(parts.year), month: Number(parts.month) - 1, date: Number(parts.day) };
}
