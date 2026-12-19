/**
 * The moon's phase, worked out from the clock: its elongation from the sun with the main periodic terms (Meeus,
 * Astronomical Algorithms, ch. 48), good to a fraction of a percent of its lit part and to minutes for the phases'
 * times. The homepage's moon (src/components/home/MoonPhase.tsx) draws from it, and falls back on it for the phases
 * when the day's data (src/lib/moonData.ts) can't be had.
 */

const rad = Math.PI / 180;
const SYNODIC = 29.530588853;

/** The moon at a moment: its elongation from the sun (0 to 360°, 0 new, 180 full), lit fraction, and whether waxing. */
export function moonAt(now: Date): { elongation: number; lit: number; waxing: boolean } {
  const t = (now.getTime() / 86_400_000 + 2_440_587.5 - 2_451_545) / 36_525;
  const d = (297.8501921 + 445_267.1114034 * t) * rad; // the mean elongation
  const m = (357.5291092 + 35_999.0502909 * t) * rad; // the sun's mean anomaly
  const mm = (134.9633964 + 477_198.8675055 * t) * rad; // the moon's
  const raw =
    d / rad +
    6.289 * Math.sin(mm) -
    2.1 * Math.sin(m) +
    1.274 * Math.sin(2 * d - mm) +
    0.658 * Math.sin(2 * d) +
    0.214 * Math.sin(2 * mm) +
    0.11 * Math.sin(d);
  const elongation = ((raw % 360) + 360) % 360;
  return { elongation, lit: (1 - Math.cos(elongation * rad)) / 2, waxing: elongation < 180 };
}

/** Days since the new moon, from the elongation. */
export const moonAge = (elongation: number) => (elongation / 360) * SYNODIC;

export type PhaseKind = "new" | "first" | "full" | "last";
export const PHASES: Record<PhaseKind, { bn: string; en: string }> = {
  new: { bn: "অমাবস্যা", en: "New moon" },
  first: { bn: "প্রথম পোয়া", en: "First quarter" },
  full: { bn: "পূর্ণিমা", en: "Full moon" },
  last: { bn: "শেষ পোয়া", en: "Last quarter" },
};
const KINDS: PhaseKind[] = ["new", "first", "full", "last"];

/** The phase's name now: new and full within about a day of them, the quarters near half lit, else the fortnight. */
export function phaseName({ lit, waxing }: { lit: number; waxing: boolean }) {
  if (lit < 0.02) return PHASES.new;
  if (lit > 0.98) return PHASES.full;
  if (Math.abs(lit - 0.5) < 0.03) return waxing ? PHASES.first : PHASES.last;
  return waxing ? { bn: "শুক্লপক্ষ", en: "Waxing" } : { bn: "কৃষ্ণপক্ষ", en: "Waning" };
}

const TITHIS: [string, string][] = [
  ["প্রতিপদ", "Pratipada"],
  ["দ্বিতীয়া", "Dvitiya"],
  ["তৃতীয়া", "Tritiya"],
  ["চতুর্থী", "Chaturthi"],
  ["পঞ্চমী", "Panchami"],
  ["ষষ্ঠী", "Shashthi"],
  ["সপ্তমী", "Saptami"],
  ["অষ্টমী", "Ashtami"],
  ["নবমী", "Navami"],
  ["দশমী", "Dashami"],
  ["একাদশী", "Ekadashi"],
  ["দ্বাদশী", "Dvadashi"],
  ["ত্রয়োদশী", "Trayodashi"],
  ["চতুর্দশী", "Chaturdashi"],
];

/** The tithi now, each 12° of elongation: শুক্ল প্রতিপদ to পূর্ণিমা, then কৃষ্ণ প্রতিপদ to অমাবস্যা. */
export function tithi(elongation: number): { bn: string; en: string } {
  const index = Math.floor(elongation / 12);
  if (index === 14) return { bn: "পূর্ণিমা", en: "Purnima" };
  if (index === 29) return { bn: "অমাবস্যা", en: "Amavasya" };
  const [bn, en] = TITHIS[index % 15];
  return index < 15 ? { bn: `শুক্ল ${bn}`, en: `Shukla ${en}` } : { bn: `কৃষ্ণ ${bn}`, en: `Krishna ${en}` };
}

/** The next `count` principal phases from a moment, found where the elongation crosses a quarter, to the minute. */
export function nextPhases(from: Date, count: number): { kind: PhaseKind; at: string }[] {
  const quarter = (time: number) => Math.floor(moonAt(new Date(time)).elongation / 90);
  const found: { kind: PhaseKind; at: string }[] = [];
  let time = from.getTime();
  const step = 6 * 3_600_000;
  while (found.length < count) {
    const next = time + step;
    if (quarter(next) !== quarter(time)) {
      let [low, high] = [time, next];
      while (high - low > 60_000) {
        const mid = (low + high) / 2;
        if (quarter(mid) === quarter(low)) low = mid;
        else high = mid;
      }
      found.push({ kind: KINDS[quarter(high)], at: new Date(high).toISOString() });
    }
    time = next;
  }
  return found;
}
