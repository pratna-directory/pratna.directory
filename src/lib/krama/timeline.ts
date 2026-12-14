/**
 * The geometry of প্রত্নক্রম's chart. The axis is linear within each epoch, and each epoch is as wide as the events
 * it holds need (one scale from 20,000 BCE would leave nearly all of it empty); each band has year marks of its
 * own, so the change of scale shows.
 */

export interface ChartEpoch {
  id: string;
  start: number;
  end: number;
}

export interface ChartEvent {
  id: string;
  /** Fractional years, BCE negative. */
  start: number;
  end?: number;
  epoch: string;
  domain: string;
}

export interface Segment extends ChartEpoch {
  x: number;
  width: number;
  count: number;
}

export const BAND_BASE = 140;
export const BAND_PER_EVENT = 64;

export function buildSegments(epochs: ChartEpoch[], events: ChartEvent[], zoom: number): Segment[] {
  let x = 0;
  return epochs.map((epoch) => {
    const count = events.filter((event) => event.epoch === epoch.id).length;
    const width = (BAND_BASE + BAND_PER_EVENT * count) * zoom;
    const segment = { ...epoch, x, width, count };
    x += width;
    return segment;
  });
}

export const totalWidth = (segments: Segment[]): number => (segments.length ? segments[segments.length - 1].x + segments[segments.length - 1].width : 0);

/** A fractional year's x, kept inside its band. */
export function xOf(year: number, segments: Segment[]): number {
  const segment = segments.find((each) => year >= each.start && year < each.end) ?? (year < segments[0].start ? segments[0] : segments[segments.length - 1]);
  const t = Math.min(1, Math.max(0, (year - segment.start) / (segment.end - segment.start)));
  return segment.x + t * segment.width;
}

const STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000];

/** Round years to mark in a band, `minPx` apart at least, and clear of its edges' break marks. */
export function ticksFor(segment: Segment, minPx = 72): number[] {
  const perYear = segment.width / (segment.end - segment.start);
  const step = STEPS.find((each) => each * perYear >= minPx) ?? STEPS[STEPS.length - 1];
  const out: number[] = [];
  for (let year = Math.ceil(segment.start / step) * step; year < segment.end; year += step) {
    if (year === 0) continue; // there's no year 0
    const x = (year - segment.start) * perYear;
    if (x > 18 && x < segment.width - 18) out.push(year);
  }
  return out;
}

export interface Placed extends ChartEvent {
  x: number;
  x2?: number;
  lane: number;
  row: number;
}

/** Events in their domains' lanes; events closer than `gap` px, or ranges that overlap, go on further rows. */
export function placeEvents(events: ChartEvent[], segments: Segment[], domains: string[], gap = 16): { placed: Placed[]; rowsPerLane: number[] } {
  const rowsPerLane = domains.map(() => 1);
  const rowEnds: number[][] = domains.map(() => []);
  const placed: Placed[] = [];
  for (const event of [...events].sort((a, b) => a.start - b.start)) {
    const lane = Math.max(0, domains.indexOf(event.domain));
    const x = xOf(event.start, segments);
    const x2 = event.end !== undefined ? Math.max(x + 6, xOf(event.end, segments)) : undefined;
    const ends = rowEnds[lane];
    let row = ends.findIndex((end) => x >= end + gap);
    if (row === -1) {
      row = ends.length;
      ends.push(0);
    }
    ends[row] = x2 ?? x;
    rowsPerLane[lane] = Math.max(rowsPerLane[lane], row + 1);
    placed.push({ ...event, x, x2, lane, row });
  }
  return { placed, rowsPerLane };
}
