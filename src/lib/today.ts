/**
 * The homepage's name, verse, event and character of the day: one of each, taken in turn from its own list, so the
 * four change together each day but don't repeat together. The day is Dhaka's. Server only.
 */
import fs from "node:fs";
import path from "node:path";
import type { SearchRow } from "@/lib/search";
import { getKrama } from "@/lib/krama/load";
import type { CompiledEvent } from "@/lib/krama/types";
import { KRAMA_OPEN } from "@/lib/site";
import { BANGLA_MONTHS, bangabda } from "@/lib/calendar/bangabda";
import { hebrewDate } from "@/lib/calendar/hebrew";
import { HIJRI_MONTHS, hijriDate } from "@/lib/calendar/hijri";
import { toBnDigits } from "@/lib/format";

export interface TodayVerse {
  work: { bn: string; en: string };
  cite: { bn: string; en: string };
  href: string;
  original: { text: string; lang: string; script: string; dir: "ltr" | "rtl" };
  bn?: string;
  en?: string;
}

export interface TodayCharacter {
  cp: number;
  char: string;
  name: string;
  unicodeScript: string;
  script: { bn: string; en: string };
}

/** Today in Dhaka, as its days since 1970 and its year, month and day. */
export function dhakaToday(now = new Date()): { day: number; year: number; month: number; date: number } {
  const [year, month, date] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(now).split("-").map(Number);
  return { day: Math.floor(Date.UTC(year, month - 1, date) / 86_400_000), year, month, date };
}

const WEEKDAYS = [
  { bn: "রবিবার", en: "Sunday" },
  { bn: "সোমবার", en: "Monday" },
  { bn: "মঙ্গলবার", en: "Tuesday" },
  { bn: "বুধবার", en: "Wednesday" },
  { bn: "বৃহস্পতিবার", en: "Thursday" },
  { bn: "শুক্রবার", en: "Friday" },
  { bn: "শনিবার", en: "Saturday" },
];
const MONTHS = [
  { bn: "জানুয়ারি", en: "January" },
  { bn: "ফেব্রুয়ারি", en: "February" },
  { bn: "মার্চ", en: "March" },
  { bn: "এপ্রিল", en: "April" },
  { bn: "মে", en: "May" },
  { bn: "জুন", en: "June" },
  { bn: "জুলাই", en: "July" },
  { bn: "আগস্ট", en: "August" },
  { bn: "সেপ্টেম্বর", en: "September" },
  { bn: "অক্টোবর", en: "October" },
  { bn: "নভেম্বর", en: "November" },
  { bn: "ডিসেম্বর", en: "December" },
];

/** The day as the homepage heads its row: the weekday, the Bengali date and the Gregorian, then the Hebrew and the Hijri. */
function dayLine({ day, year, month, date }: { day: number; year: number; month: number; date: number }) {
  const weekday = WEEKDAYS[(day + 4) % 7]; // 1 January 1970 was a Thursday.
  const bangla = bangabda(year, month, date);
  const bMonth = BANGLA_MONTHS[bangla.month];
  const hebrew = hebrewDate(year, month, date);
  const hijri = hijriDate(year, month, date);
  const hMonth = HIJRI_MONTHS[hijri.month];
  return {
    weekday,
    bangla: { bn: `${toBnDigits(bangla.date)} ${bMonth.bn} ${toBnDigits(bangla.year)}`, en: `${bangla.date} ${bMonth.en} ${bangla.year}` },
    gregorian: { bn: `${toBnDigits(date)} ${MONTHS[month - 1].bn} ${toBnDigits(year)}`, en: `${date} ${MONTHS[month - 1].en} ${year}` },
    /** The day and month alone, as "on this day" says it. */
    dayMonth: { bn: `${toBnDigits(date)} ${MONTHS[month - 1].bn}`, en: `${date} ${MONTHS[month - 1].en}` },
    hebrew: { bn: `${toBnDigits(hebrew.date)} ${hebrew.month.bn} ${toBnDigits(hebrew.year)}`, en: `${hebrew.date} ${hebrew.month.en} ${hebrew.year}` },
    hijri: { bn: `${toBnDigits(hijri.date)} ${hMonth.bn} ${toBnDigits(hijri.year)} হিজরি`, en: `${hijri.date} ${hMonth.en} ${hijri.year} AH` },
  };
}

/** A list of the day's picks; none where a copy goes without data/today. */
const read = <T>(file: string): T[] => {
  const at = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "today", file);
  return fs.existsSync(at) ? (JSON.parse(fs.readFileSync(at, "utf8")) as T[]) : [];
};
const nth = <T>(list: T[], day: number): T | undefined => (list.length ? list[day % list.length] : undefined);

/**
 * The event of the day, while প্রত্নক্রম is open: one that happened on today's date, or else on the next date to
 * come round, as its own page's "on this day" picks.
 */
function eventOf(day: number, month: number, date: number): CompiledEvent | undefined {
  if (!KRAMA_OPEN) return undefined;
  const dated = getKrama().events.filter((event) => event.granularity === "exact_date" && event.date.start.month && event.date.start.day);
  // How many days on its date comes round, roughly: months count 31 days, which keeps the order.
  const key = (event: CompiledEvent) => {
    const ahead = (event.date.start.month! - month) * 31 + event.date.start.day! - date;
    return ahead < 0 ? ahead + 12 * 31 : ahead;
  };
  const soonest = Math.min(...dated.map(key));
  return nth(
    dated.filter((event) => key(event) === soonest),
    day
  );
}

export function today(rows: SearchRow[], now = new Date()) {
  const when = dhakaToday(now);
  const { day, month, date } = when;
  return {
    date: dayLine(when),
    name: nth([...rows].sort((a, b) => a.slug.localeCompare(b.slug)), day),
    verse: nth(read<TodayVerse>("verses.json"), day),
    event: eventOf(day, month, date),
    character: nth(read<TodayCharacter>("characters.json"), day),
  };
}
