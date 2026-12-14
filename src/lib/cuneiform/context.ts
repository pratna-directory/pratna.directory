/**
 * Reading cuneiform by its neighbours: which reading a sign has, given the readings around it. A sign's readings
 * are weighed first by how often texts read the sign so (its prior), then by how likely each is beside its
 * neighbours' (a bigram of readings, learned from the signs and readings of eBL's and ETCSL's editions, with the
 * word's edges as tokens of their own), and for pairs the editions never show, by how likely their kinds are
 * together (a determinative, a logogram, a syllable CV, VC, CVC…, a number). A word is read as a run of segments,
 * each one sign or several read together (gilgameš₂ is seven signs, dir is SI.A, {id₂} is A.ENGUR), every way of
 * cutting it weighed (readSegments): the likeliest reading, and each segment's probability given the whole word.
 * scripts/build-cuneify-context.mts builds the model (public/unicode/cuneiform/context.json) and measures it on
 * editions' lines kept out of its training.
 */

/** A language's model: counts from the editions. */
export interface LangModel {
  /** Readings, and how often each stands (word edges as "<w>"). */
  uni: Record<string, number>;
  total: number;
  /** Pairs of readings, "previous\tnext", and how often; with each reading's count as the first of a pair. */
  big: Record<string, number>;
  first: Record<string, number>;
  /** Pairs of kinds of reading, "previous\tnext", and each kind's count as the first of a pair and overall. */
  kinds: Record<string, number>;
  kindFirst: Record<string, number>;
  kindTotal: Record<string, number>;
  /** How often each sign was read each way in the editions, determinatives in braces ({d}). */
  signs: Record<string, Record<string, number>>;
}

export interface ContextModel {
  akk: LangModel;
  sux: LangModel;
  /** How much a pair's kinds count where the pair itself is rare (β), and how much context counts against the prior. */
  beta: number;
  weight: number;
}

export const EDGE = "<w>";
export const NUMBER = "#";

/** A reading's kind: a word's edge, a determinative, a number, a logogram, or a syllable by its shape (CV, VC…). */
export function kindOf(reading: string): string {
  if (reading === EDGE || reading === NUMBER) return reading;
  if (/^\{.*\}$/.test(reading)) return "D";
  if (/^\d/.test(reading)) return NUMBER;
  if (/^[A-ZŠĜḪṢṬ]/.test(reading)) return "L";
  const bare = reading.replace(/[₀-₉ₓ\d]+$/u, "").normalize("NFD").replace(/\p{M}/gu, "");
  const shape = bare.replace(/[aeiou]/g, "V").replace(/[^V]/g, "C").replace(/(.)\1+/g, "$1$1");
  return shape.length > 3 ? "s:long" : `s:${shape}`;
}

/** A reading as the model counts it: ĝ for ŋ, h for ḫ, so editions and counts spelling them otherwise agree. */
export const modelKey = (reading: string) => reading.normalize("NFC").replace(/ŋ/g, "ĝ").replace(/Ŋ/g, "Ĝ").replace(/ḫ/g, "h").replace(/Ḫ/g, "H");

const sizes = new WeakMap<LangModel, { readings: number; kinds: number; kindTotal: number }>();
function sizesOf(model: LangModel) {
  let found = sizes.get(model);
  if (!found) {
    found = {
      readings: Object.keys(model.uni).length,
      kinds: Object.keys(model.kindTotal).length || 1,
      kindTotal: Object.values(model.kindTotal).reduce((sum, each) => sum + each, 0) || 1,
    };
    sizes.set(model, found);
  }
  return found;
}

/** log P(next | previous) / P(next): how much likelier the pair is than the next reading alone. */
function lift(model: LangModel, beta: number, previous: string, next: string): number {
  const { readings, kinds, kindTotal } = sizesOf(model);
  const pNext = ((model.uni[next] ?? 0) + 0.5) / (model.total + 0.5 * readings);
  const kp = kindOf(previous);
  const kn = kindOf(next);
  // P(kind of next | kind of previous) / P(kind of next): what the kinds alone say.
  const kindLift = (((model.kinds[`${kp}\t${kn}`] ?? 0) + 1) / ((model.kindFirst[kp] ?? 0) + kinds)) / (((model.kindTotal[kn] ?? 0) + 1) / (kindTotal + kinds));
  const pair = model.big[`${previous}\t${next}`] ?? 0;
  const firsts = model.first[previous] ?? 0;
  const pNextGiven = (pair + beta * kindLift * pNext) / (firsts + beta);
  return Math.log(pNextGiven / pNext);
}

export interface Candidate {
  reading: string;
  /** How often texts read the sign so (the prior's count). */
  count: number;
}

/** A reading of one sign or of several together (gilgameš₂, dir = SI.A), where it starts in its word, with its log weight. */
export interface Segment {
  start: number;
  length: number;
  reading: string;
  count: number;
  /** log P(signs, reading): how often texts read these signs so, among all their readings of anything. */
  weight: number;
}

/**
 * A word read as a run of segments, each one sign or several read together: every way of cutting the word into
 * readings is weighed (each segment's weight, and each reading beside the one before it, the word's edges
 * included), and the likeliest is given (Viterbi), with each segment's probability of being in the reading
 * (forward–backward over the segments). Several signs read as one count once, so a word is read as a whole name
 * where texts read its signs together more than one by one.
 */
export function readSegments(model: ContextModel, lang: "akk" | "sux", length: number, byStart: Segment[][]): { best: Segment[]; probability: Map<Segment, number> } {
  const m = model[lang];
  const state = (reading: string) => (/^\d/.test(reading) || reading === NUMBER ? NUMBER : reading.startsWith("{") ? reading : modelKey(reading));
  const step = (previous: string, next: string) => model.weight * lift(m, model.beta, state(previous), state(next));
  const logSum = (values: number[]) => {
    const top = Math.max(...values);
    return top === -Infinity ? top : top + Math.log(values.reduce((sum, value) => sum + Math.exp(value - top), 0));
  };
  const byEnd: Segment[][] = Array.from({ length: length + 1 }, () => []);
  for (const segments of byStart) for (const segment of segments) byEnd[segment.start + segment.length].push(segment);
  const forward = new Map<Segment, number>();
  const viterbi = new Map<Segment, { score: number; from: Segment | null }>();
  for (let i = 0; i < length; i++)
    for (const segment of byStart[i] ?? []) {
      if (i === 0) {
        const start = segment.weight + step(EDGE, segment.reading);
        forward.set(segment, start);
        viterbi.set(segment, { score: start, from: null });
        continue;
      }
      const before = byEnd[i].filter((previous) => forward.has(previous));
      if (!before.length) continue;
      forward.set(segment, segment.weight + logSum(before.map((previous) => forward.get(previous)! + step(previous.reading, segment.reading))));
      let best: { score: number; from: Segment | null } = { score: -Infinity, from: null };
      for (const previous of before) {
        const score = viterbi.get(previous)!.score + step(previous.reading, segment.reading) + segment.weight;
        if (score > best.score) best = { score, from: previous };
      }
      viterbi.set(segment, best);
    }
  const backward = new Map<Segment, number>();
  for (let i = length - 1; i >= 0; i--)
    for (const segment of byStart[i] ?? []) {
      const end = segment.start + segment.length;
      if (end === length) {
        backward.set(segment, step(segment.reading, EDGE));
        continue;
      }
      const after = (byStart[end] ?? []).filter((next) => backward.has(next));
      if (after.length) backward.set(segment, logSum(after.map((next) => step(segment.reading, next.reading) + next.weight + backward.get(next)!)));
    }
  const finals = byEnd[length].filter((segment) => forward.has(segment) && backward.has(segment));
  const total = logSum(finals.map((segment) => forward.get(segment)! + backward.get(segment)!));
  const probability = new Map<Segment, number>();
  for (const [segment, alpha] of forward) if (backward.has(segment)) probability.set(segment, Math.exp(alpha + backward.get(segment)! - total));
  // The likeliest reading: back from the best last segment.
  let last: Segment | null = null;
  let top = -Infinity;
  for (const segment of finals) {
    const score = viterbi.get(segment)!.score + step(segment.reading, EDGE);
    if (score > top) [top, last] = [score, segment];
  }
  const best: Segment[] = [];
  for (let at: Segment | null = last; at; at = viterbi.get(at)!.from) best.unshift(at);
  return { best, probability };
}
