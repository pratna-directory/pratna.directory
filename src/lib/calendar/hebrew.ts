/**
 * A Gregorian date in the Hebrew calendar. The calendar is fixed arithmetic (Hillel II's, since the 4th century): the
 * molad, the 19-year cycle of leap years with a second Adar, and the rules that move Rosh Hashanah, so it's worked
 * out, not observed. The runtime's own Intl (ICU) has it, so only the month names are given here. The Hebrew day
 * starts at sunset; this is the date of the daytime, as calendars print it.
 */

/** The months, by the names ICU gives them in English: in Bengali letters, and as they're usually spelled in English. */
const MONTHS: Record<string, { bn: string; en: string }> = {
  Tishri: { bn: "তিশরি", en: "Tishrei" },
  Heshvan: { bn: "হেশভান", en: "Heshvan" },
  Kislev: { bn: "কিসলেভ", en: "Kislev" },
  Tevet: { bn: "তেভেত", en: "Tevet" },
  Shevat: { bn: "শেভাত", en: "Shevat" },
  "Adar I": { bn: "প্রথম আদার", en: "Adar I" },
  Adar: { bn: "আদার", en: "Adar" },
  "Adar II": { bn: "দ্বিতীয় আদার", en: "Adar II" },
  Nisan: { bn: "নিসান", en: "Nisan" },
  Iyar: { bn: "ইয়ার", en: "Iyar" },
  Sivan: { bn: "সিভান", en: "Sivan" },
  Tamuz: { bn: "তামুজ", en: "Tammuz" },
  Av: { bn: "আভ", en: "Av" },
  Elul: { bn: "এলুল", en: "Elul" },
};

const FORMAT = new Intl.DateTimeFormat("en-u-ca-hebrew", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });

/** The Hebrew year, month and day of a Gregorian date (month 1–12). */
export function hebrewDate(year: number, month: number, date: number): { year: number; month: { bn: string; en: string }; date: number } {
  const parts = Object.fromEntries(FORMAT.formatToParts(new Date(Date.UTC(year, month - 1, date, 12))).map(({ type, value }) => [type, value]));
  const name = MONTHS[parts.month];
  if (!name) throw new Error(`Unknown Hebrew month: ${parts.month}`);
  return { year: Number(parts.year), month: name, date: Number(parts.day) };
}
