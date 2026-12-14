/**
 * Deterministic phonotactic analysis of broad IPA transcriptions.
 * Everything the site shows about a name's sound (CV skeleton, syllable count, sonority,
 * sweetness, vibe) is computed here; the data files only store the IPA and the stress.
 */
import type {
  CodaType,
  PhoneticProfile,
  Phonetics,
  StoredPhoneticProfile,
  StoredPhonetics,
  TerminalSoundClass,
  VibePreset,
} from "@/types/pratnakosha";

/** The sonority hierarchy, highest first. */
const RANK = {
  OPEN_VOWEL: 10,
  MID_CLOSE_VOWEL: 9,
  GLIDE: 8,
  LIQUID: 7,
  NASAL: 6,
  VOICED_FRICATIVE: 5,
  VOICELESS_FRICATIVE: 4,
  AFFRICATE: 2,
  PLOSIVE: 1,
} as const;

const RANK_BY_SYMBOL: Record<string, number> = {};
const addSymbols = (symbols: string, rank: number) => {
  for (const symbol of symbols) RANK_BY_SYMBOL[symbol] = rank;
};
addSymbols("aɐɑɒæɶ", RANK.OPEN_VOWEL);
addSymbols("iyɨʉɯuɪʏʊeøɘɵɤoəɛœɜɞʌɔ", RANK.MID_CLOSE_VOWEL);
addSymbols("jwɥɰ", RANK.GLIDE);
addSymbols("lrɾɹɻɽɭʎɫʀɺ", RANK.LIQUID);
addSymbols("mnŋɲɳɱɴ", RANK.NASAL);
addSymbols("vzʒðɣɦʝʕβʐɮʑʁ", RANK.VOICED_FRICATIVE);
addSymbols("fsʃθxhçħχɸʂɕɬʍʜ", RANK.VOICELESS_FRICATIVE);
addSymbols("ʧʤʦʣʨʥ", RANK.AFFRICATE);
addSymbols("ptkbdgɡqɢʈɖcɟʔʡ", RANK.PLOSIVE);

const VOWEL_RANKS: number[] = [RANK.OPEN_VOWEL, RANK.MID_CLOSE_VOWEL];

const SYLLABLE_BREAKS = new Set([".", " ", "ˈ", "ˌ", "-", "‿"]);
/** Parts of the preceding sound (aspiration, labialisation and so on), not sounds themselves. */
const MODIFIERS = new Set(["ʰ", "ʱ", "ʷ", "ʲ", "ˠ", "ˤ", "ⁿ", "ˡ", "ʼ"]);
const LENGTH_MARK = "ː";
const TIE_BARS = new Set(["͡", "͜"]);
const SYLLABIC_MARKS = new Set(["̩", "̍"]);
const NON_SYLLABIC_MARKS = new Set(["̯", "̑"]);
/** Affricates are often written without a tie bar. */
const UNTIED_AFFRICATES = new Set(["tʃ", "dʒ", "ʈʂ", "ɖʐ", "tɕ", "dʑ"]);

interface Phoneme {
  symbol: string;
  rank: number;
  /** A consonant carrying the syllabic mark, like the r in /ɦŕ̩.dɐ.jɐ/. */
  syllabic: boolean;
  /** A vowel carrying the non-syllabic mark, like the o in /o̯a/. */
  nonSyllabic: boolean;
}

interface Syllable {
  onset: Phoneme[];
  nucleus: Phoneme[];
  coda: Phoneme[];
}

const isVowel = (phoneme: Phoneme) => VOWEL_RANKS.includes(phoneme.rank);
const isNucleus = (phoneme: Phoneme) => phoneme.syllabic || (isVowel(phoneme) && !phoneme.nonSyllabic);

/** Takes one bare transcription: "/ʃa.ɾa/ ~ /sa.ɾa/" gives "ʃa.ɾa", and "(h)" optional sounds go. */
function cleanTranscription(ipa: string): string {
  const firstVariant = ipa.split(/[~|,]/)[0];
  return firstVariant
    .replace(/[/[\]]/g, "")
    .replace(/\([^)]*\)/g, "")
    .trim()
    .normalize("NFD")
    .replace(/ç/g, "ç"); // NFD would otherwise turn the fricative ç into the stop c.
}

/** Splits a transcription into runs of phonemes, one run per explicit syllable break. */
function tokenize(ipa: string): Phoneme[][] {
  const runs: Phoneme[][] = [[]];
  let joinNext = false;

  for (const char of cleanTranscription(ipa)) {
    const run = runs[runs.length - 1];
    const last = run[run.length - 1];

    if (SYLLABLE_BREAKS.has(char)) {
      runs.push([]);
    } else if (TIE_BARS.has(char)) {
      joinNext = true;
    } else if (SYLLABIC_MARKS.has(char)) {
      if (last && !isVowel(last)) last.syllabic = true;
    } else if (NON_SYLLABIC_MARKS.has(char)) {
      if (last && isVowel(last)) last.nonSyllabic = true;
    } else if (char === LENGTH_MARK) {
      // A long consonant is a geminate: it closes one syllable and opens the next.
      if (last && !isVowel(last)) run.push({ ...last });
    } else if (!MODIFIERS.has(char) && RANK_BY_SYMBOL[char] !== undefined) {
      const rank = RANK_BY_SYMBOL[char];
      if (joinNext && last) {
        // Tied sounds are one phoneme: an affricate, or a single vowel nucleus.
        if (!isVowel(last)) last.rank = RANK.AFFRICATE;
        last.symbol += char;
        joinNext = false;
      } else if (last && UNTIED_AFFRICATES.has(last.symbol + char)) {
        last.symbol += char;
        last.rank = RANK.AFFRICATE;
      } else {
        run.push({ symbol: char, rank, syllabic: false, nonSyllabic: false });
      }
    }
    // Anything else is a diacritic or tone letter with no bearing on syllable structure.
  }

  return runs.filter((run) => run.length > 0);
}

/** Maximal onset, except that only obstruent + liquid or glide clusters can open a syllable. */
function onsetSizeBetweenNuclei(consonants: Phoneme[]): number {
  if (consonants.length < 2) return consonants.length;
  const [first, second] = consonants.slice(-2);
  const secondIsSonorant = second.rank === RANK.LIQUID || second.rank === RANK.GLIDE;
  const firstIsObstruent = first.rank <= RANK.VOICED_FRICATIVE;
  return firstIsObstruent && secondIsSonorant ? 2 : 1;
}

function syllabifyRun(run: Phoneme[]): Syllable[] {
  const nuclei = run.flatMap((phoneme, index) => (isNucleus(phoneme) ? [index] : []));
  if (nuclei.length === 0) return [];

  return nuclei.map((nucleusIndex, position) => {
    const nucleus = [run[nucleusIndex]];
    let next = nucleusIndex + 1;
    // A non-syllabic vowel straight after the nucleus is the second half of a falling diphthong.
    while (run[next]?.nonSyllabic) nucleus.push(run[next++]);

    const nextNucleus = nuclei[position + 1];
    let codaEnd = run.length;
    if (nextNucleus !== undefined) {
      const between = run.slice(next, nextNucleus);
      codaEnd = nextNucleus - onsetSizeBetweenNuclei(between);
    }

    const previousNucleus = nuclei[position - 1];
    let onsetStart = 0;
    if (previousNucleus !== undefined) {
      let previousEnd = previousNucleus + 1;
      while (run[previousEnd]?.nonSyllabic) previousEnd++;
      const between = run.slice(previousEnd, nucleusIndex);
      onsetStart = nucleusIndex - onsetSizeBetweenNuclei(between);
    }

    return {
      onset: run.slice(onsetStart, nucleusIndex),
      nucleus,
      coda: run.slice(next, codaEnd),
    };
  });
}

function syllabify(ipa: string): Syllable[] {
  const syllables: Syllable[] = [];
  let stranded: Phoneme[] = [];

  for (const run of tokenize(ipa)) {
    const runSyllables = syllabifyRun(run);
    if (runSyllables.length === 0) {
      // A run with no vowel, as in /t.ka/: it joins the syllable before it, or the next one.
      const previous = syllables[syllables.length - 1];
      if (previous) previous.coda.push(...run);
      else stranded.push(...run);
      continue;
    }
    runSyllables[0].onset.unshift(...stranded);
    stranded = [];
    syllables.push(...runSyllables);
  }

  return syllables;
}

const skeletonOf = (syllable: Syllable) =>
  "C".repeat(syllable.onset.length) + "V" + "C".repeat(syllable.coda.length);

/** "/ʃa.ra.o̯at/" gives "CV.CV.CVC". */
export function extractSyllableSkeleton(ipa: string): string {
  return syllabify(ipa).map(skeletonOf).join(".");
}

const roundTo = (value: number, places: number) => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

function phonemesOf(syllables: Syllable[]): Phoneme[] {
  return syllables.flatMap((syllable) => [...syllable.onset, ...syllable.nucleus, ...syllable.coda]);
}

function sonorityOf(phonemes: Phoneme[]): number {
  if (phonemes.length === 0) return 0;
  // Non-syllabic vowels behave as glides.
  const ranks = phonemes.map((phoneme) => (phoneme.nonSyllabic ? RANK.GLIDE : phoneme.rank));
  return (ranks.reduce((sum, rank) => sum + rank, 0) / ranks.length) * 10;
}

/** The mean sonority rank of the name's phonemes, scaled so that all open vowels would score 100. */
export function computeSonorityScore(ipa: string): number {
  return roundTo(sonorityOf(phonemesOf(syllabify(ipa))), 1);
}

const SWEETNESS_WEIGHT = { sonority: 0.6, openSyllables: 0.4 };
const SWEETNESS_PENALTY = { heavyCoda: 8, harshGeminate: 6 };

const openRatioOf = (syllables: Syllable[]) =>
  syllables.length === 0
    ? 0
    : syllables.filter((syllable) => syllable.coda.length === 0).length / syllables.length;

const heavyCodaCount = (syllables: Syllable[]) =>
  syllables.filter((syllable) => syllable.coda.length >= 2).length;

/** A geminate obstruent across a syllable boundary, as in /taɦ.ɦo/. Sonorant geminates are fine. */
function harshGeminateCount(syllables: Syllable[]): number {
  return syllables.slice(1).filter((syllable, index) => {
    const coda = syllables[index].coda;
    const closing = coda[coda.length - 1];
    const opening = syllable.onset[0];
    return closing && opening && closing.symbol === opening.symbol && closing.rank <= RANK.VOICED_FRICATIVE;
  }).length;
}

function sweetnessOf(syllables: Syllable[]): number {
  const score =
    SWEETNESS_WEIGHT.sonority * sonorityOf(phonemesOf(syllables)) +
    SWEETNESS_WEIGHT.openSyllables * openRatioOf(syllables) * 100 -
    SWEETNESS_PENALTY.heavyCoda * heavyCodaCount(syllables) -
    SWEETNESS_PENALTY.harshGeminate * harshGeminateCount(syllables);
  return Math.max(0, Math.min(100, score));
}

/** 60% sonority + 40% open-syllable ratio, minus penalties for heavy codas and harsh geminates. */
export function computeSweetnessIndex(ipa: string): number {
  return roundTo(sweetnessOf(syllabify(ipa)), 1);
}

export interface VibeMetrics {
  syllableCount: number;
  openSyllableRatio: number;
  sweetnessIndex: number;
  /** The share of consonants that are glides, liquids or nasals. */
  sonorantRatio: number;
  /** Whether every syllable before the last is open. */
  onlyLastSyllableMayClose: boolean;
  /** The last syllable closes on exactly one stop or nasal. */
  closesOnCleanConsonant: boolean;
}

const SOFT_SWEETNESS_THRESHOLD = 78;
const SOFT_SONORANT_RATIO = 0.5;

export function mapToHumanVibe(metrics: VibeMetrics): VibePreset {
  if (
    metrics.openSyllableRatio === 1 &&
    metrics.sweetnessIndex > SOFT_SWEETNESS_THRESHOLD &&
    metrics.sonorantRatio >= SOFT_SONORANT_RATIO
  ) {
    return "soft_flowing";
  }
  if (metrics.syllableCount >= 2 && metrics.onlyLastSyllableMayClose && metrics.closesOnCleanConsonant) {
    return "melodic_crisp_finish";
  }
  return metrics.syllableCount >= 3 ? "grand_resonant" : "crisp_modern";
}

function vibeMetricsOf(syllables: Syllable[]): VibeMetrics {
  const consonants = phonemesOf(syllables).filter((phoneme) => !isVowel(phoneme) || phoneme.nonSyllabic);
  const sonorants = consonants.filter((phoneme) => phoneme.nonSyllabic || phoneme.rank >= RANK.NASAL);
  const lastCoda = syllables[syllables.length - 1]?.coda ?? [];
  return {
    syllableCount: syllables.length,
    openSyllableRatio: openRatioOf(syllables),
    sweetnessIndex: sweetnessOf(syllables),
    sonorantRatio: consonants.length === 0 ? 1 : sonorants.length / consonants.length,
    onlyLastSyllableMayClose: syllables.slice(0, -1).every((syllable) => syllable.coda.length === 0),
    closesOnCleanConsonant:
      lastCoda.length === 1 && (lastCoda[0].rank === RANK.PLOSIVE || lastCoda[0].rank === RANK.NASAL),
  };
}

export function analyzeVibe(ipa: string): VibePreset {
  return mapToHumanVibe(vibeMetricsOf(syllabify(ipa)));
}

function terminalSoundOf(syllables: Syllable[]): TerminalSoundClass {
  const last = phonemesOf(syllables).pop();
  if (!last || isVowel(last)) return "vowel";
  if (last.syllabic) return "vowel";
  if (last.rank === RANK.GLIDE) return "glide";
  if (last.rank === RANK.LIQUID) return "liquid";
  if (last.rank === RANK.NASAL) return "nasal";
  if (last.rank === RANK.AFFRICATE) return "affricate";
  return last.rank === RANK.PLOSIVE ? "stop" : "fricative";
}

function deriveProfile(stored: StoredPhoneticProfile): PhoneticProfile {
  const syllables = syllabify(stored.ipa);
  return {
    ...stored,
    syllable_count: syllables.length,
    skeleton: syllables.map(skeletonOf).join("."),
    coda_types: syllables.map((syllable): CodaType => (syllable.coda.length === 0 ? "open" : "closed")),
    terminal_sound: terminalSoundOf(syllables),
  };
}

/** Fills in everything derivable from the stored IPA. Metrics describe the Bengali form. */
export function derivePhonetics(stored: StoredPhonetics): Phonetics {
  const syllables = syllabify(stored.target.ipa);
  return {
    target: deriveProfile(stored.target),
    source: deriveProfile(stored.source),
    metrics: {
      open_syllable_ratio: roundTo(openRatioOf(syllables), 2),
      sonority_score: roundTo(sonorityOf(phonemesOf(syllables)), 1),
      sweetness_index: roundTo(sweetnessOf(syllables), 1),
    },
    vibe_preset: mapToHumanVibe(vibeMetricsOf(syllables)),
  };
}
