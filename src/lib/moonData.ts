import { nextPhases, type PhaseKind } from "./moon";
import { dhakaToday } from "./today";

/**
 * The day's moon from the US Naval Observatory's public API (aa.usno.navy.mil/data/api): the next principal phases'
 * times, and the moonrise and moonset in Dhaka. Each day's answer is cached for half a day; if the API doesn't answer
 * within three seconds, the phases are worked out here (src/lib/moon.ts) and the rise and set left out. Server only.
 */
export type MoonDay = {
  phases: { kind: PhaseKind; at: string }[];
  /** Dhaka's moonrise and moonset today, as HH:MM, when known. */
  rise?: string;
  set?: string;
  /** Whether the phases came from the observatory or were worked out here. */
  source: "usno" | "computed";
};

const API = "https://aa.usno.navy.mil/api";
const KIND: Record<string, PhaseKind> = { "New Moon": "new", "First Quarter": "first", "Full Moon": "full", "Last Quarter": "last" };

async function get<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${API}${path}`, { next: { revalidate: 43_200 }, signal: AbortSignal.timeout(3000) });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

type Phases = { phasedata?: { year: number; month: number; day: number; time: string; phase: string }[] };
type OneDay = { properties?: { data?: { moondata?: { phen: string; time: string }[] } } };

export async function moonDay(now = new Date()): Promise<MoonDay> {
  const { year, month, date } = dhakaToday(now);
  const day = `${year}-${String(month).padStart(2, "0")}-${String(date).padStart(2, "0")}`;
  const [phases, oneDay] = await Promise.all([
    get<Phases>(`/moon/phases/date?date=${day}&nump=5`),
    get<OneDay>(`/rstt/oneday?date=${day}&coords=23.81,90.41&tz=6`),
  ]);
  const moondata = oneDay?.properties?.data?.moondata ?? [];
  const time = (phen: string) => moondata.find((each) => each.phen === phen)?.time;
  // The observatory's times are UT; those already past today are dropped.
  const listed = (phases?.phasedata ?? [])
    .filter((each) => KIND[each.phase])
    .map((each) => ({ kind: KIND[each.phase], at: new Date(`${each.year}-${String(each.month).padStart(2, "0")}-${String(each.day).padStart(2, "0")}T${each.time}:00Z`).toISOString() }))
    .filter((each) => each.at > now.toISOString())
    .slice(0, 4);
  return {
    phases: listed.length === 4 ? listed : nextPhases(now, 4),
    rise: time("Rise"),
    set: time("Set"),
    source: listed.length === 4 ? "usno" : "computed",
  };
}
