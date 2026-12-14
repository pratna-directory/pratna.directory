/**
 * প্রত্নক্রম's dates. Years use historical numbering: negative is BCE, and there is no year 0 (1 BCE is followed by
 * 1 CE). Months and days are for CE dates only, checked against the Gregorian calendar.
 */
import type { DatePoint, Granularity } from "./types.ts";

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** What's wrong with a date, or null if it's a real calendar date. */
export function validateDatePoint(point: DatePoint): string | null {
  if (!Number.isInteger(point.year) || point.year === 0) return "year must be a non-zero integer (use -1 for 1 BCE)";
  if (point.day !== undefined && point.month === undefined) return "day given without month";
  if (point.month !== undefined) {
    if (!Number.isInteger(point.month) || point.month < 1 || point.month > 12) return "month must be 1–12";
    if (point.year < 0) return "month/day precision is not supported for BCE dates";
  }
  if (point.day !== undefined) {
    const max = daysInMonth(point.year, point.month!);
    if (!Number.isInteger(point.day) || point.day < 1 || point.day > max) return `day must be 1–${max} for ${point.year}-${String(point.month).padStart(2, "0")}`;
  }
  return null;
}

/** A date in decimal years, comparable with the epochs' bounds: 1971-03-25 → 1971.0325, 450 BCE → -450. */
export function toSortKey(point: DatePoint): number {
  const fraction = (point.month ?? 0) / 100 + (point.day ?? 0) / 10000;
  return Math.round((point.year + (point.year < 0 ? -fraction : fraction)) * 10000) / 10000;
}

export const compareDatePoints = (a: DatePoint, b: DatePoint): number => toSortKey(a) - toSortKey(b);

export function granularityOf(start: DatePoint, approx: boolean, hasEnd: boolean): Granularity {
  if (approx || hasEnd) return "approximate";
  if (start.day !== undefined) return "exact_date";
  if (start.month !== undefined) return "month";
  return "year";
}

/** "0606", "1971-03", "1971-03-25"; none for BCE. */
export function toIso(point: DatePoint): string | undefined {
  if (point.year < 0) return undefined;
  const year = String(point.year).padStart(4, "0");
  if (point.month === undefined) return year;
  const month = `${year}-${String(point.month).padStart(2, "0")}`;
  return point.day === undefined ? month : `${month}-${String(point.day).padStart(2, "0")}`;
}

/** A date in fractional years, for the chart: 1971-03-25 → 1971.23. */
export const positionOf = (point: DatePoint): number => point.year + (point.month ? (point.month - 1) / 12 : 0) + (point.day ? (point.day - 1) / 365.25 : 0);

/** Bengali digits as ASCII ones, everything else left. */
export const bnDigitsToAscii = (text: string): string => text.replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6));
