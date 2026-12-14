import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import {
  analyzeVibe,
  computeSonorityScore,
  computeSweetnessIndex,
  derivePhonetics,
  extractSyllableSkeleton,
  mapToHumanVibe,
} from "./phonotactics.ts";

describe("extractSyllableSkeleton", () => {
  const cases: Array<[string, string, string]> = [
    ["open syllables", "/ʃi.mi/", "CV.CV"],
    ["rising diphthong as an onset", "/ʃa.ra.o̯at/", "CV.CV.CVC"],
    ["falling diphthong as one nucleus", "/kai̯.ta/", "CV.CV"],
    ["aspirated stop is one consonant", "/kʰa.bʱi/", "CV.CV"],
    ["tied affricate is one consonant", "/ɔɾ.d͡ʒo.mɔn/", "VC.CV.CVC"],
    ["untied affricate is one consonant", "/tʃa.dʒa/", "CV.CV"],
    ["tied vowels are one nucleus", "/ka͡i.ta/", "CV.CV"],
    ["nasalised vowel", "/ã.mi/", "V.CV"],
    ["long vowel is still one V", "/saː.raː/", "CV.CV"],
    ["syllabic consonant is a nucleus", "/ɦŕ̩.dɐ.jɐ/", "CV.CV.CV"],
    ["stress mark breaks syllables", "/saːˈraːh/", "CV.CVC"],
    ["no breaks written", "/kamal/", "CV.CVC"],
    ["mixed breaks", "/piˈtaːħ.ħaːtip/", "CV.CVC.CV.CVC"],
    ["long consonant is a geminate", "/atːa/", "VC.CV"],
    ["optional sound is ignored", "/saː.ra(h)/", "CV.CV"],
    ["tone letters are ignored", "/sa˥˩.la˥˥/", "CV.CV"],
    ["ç is a fricative, not c + cedilla", "/çi.ja/", "CV.CV"],
    ["heavy coda", "/ptɑhˈhoːtp/", "CCVC.CVCC"],
    ["only the first variant counts", "/ʃa.ɾa/ ~ /sa.ɾa/", "CV.CV"],
    ["empty input", "", ""],
  ];
  for (const [name, ipa, expected] of cases) {
    test(name, () => assert.equal(extractSyllableSkeleton(ipa), expected));
  }
});

describe("computeSonorityScore", () => {
  test("uses the universal hierarchy", () => {
    // ʃ fricative 4, a vowel 10, ɾ liquid 7, a vowel 10
    assert.equal(computeSonorityScore("/ʃa.ɾa/"), 77.5);
  });
  test("all open vowels score the maximum", () => assert.equal(computeSonorityScore("/a.a/"), 100));
  test("plosives pull the score down", () => assert.equal(computeSonorityScore("/ta/"), 55));
  test("aspiration doesn't change the class", () =>
    assert.equal(computeSonorityScore("/tʰa/"), computeSonorityScore("/ta/")));
  test("affricates rank between fricatives and plosives", () =>
    assert.equal(computeSonorityScore("/t͡ʃa/"), 60));
  test("empty input scores zero", () => assert.equal(computeSonorityScore(""), 0));
});

describe("computeSweetnessIndex", () => {
  test("is 60% sonority plus 40% open-syllable ratio", () => {
    // 0.6 × 77.5 + 0.4 × 100
    assert.equal(computeSweetnessIndex("/ʃa.ɾa/"), 86.5);
  });
  test("rewards open syllables", () =>
    assert.ok(computeSweetnessIndex("/ma.la/") > computeSweetnessIndex("/mal.lam/")));
  test("penalises heavy coda clusters", () => {
    const withCluster = computeSweetnessIndex("/kamp/");
    const sonorityOnly = 0.6 * computeSonorityScore("/kamp/");
    assert.equal(withCluster, Math.round((sonorityOnly - 8) * 10) / 10);
  });
  test("penalises harsh geminates but not sonorant ones", () => {
    const expectedStop = 0.6 * computeSonorityScore("/at.ta/") + 0.4 * 50 - 6;
    assert.equal(computeSweetnessIndex("/at.ta/"), Math.round(expectedStop * 10) / 10);
    const expectedLiquid = 0.6 * computeSonorityScore("/al.la/") + 0.4 * 50;
    assert.equal(computeSweetnessIndex("/al.la/"), Math.round(expectedLiquid * 10) / 10);
  });
  test("never leaves the 0-100 range", () => {
    assert.ok(computeSweetnessIndex("/tkt.pkt.tkp/") >= 0);
    assert.ok(computeSweetnessIndex("/a.a.a/") <= 100);
  });
});

describe("analyzeVibe", () => {
  const cases: Array<[string, string, string]> = [
    ["open, sonorant-rich and sweet", "/ʃa.ɾa/", "soft_flowing"],
    ["open with a glide", "/hi.ja/", "soft_flowing"],
    ["open until a final stop (the Sarawat case)", "/ʃa.ra.o̯at/", "melodic_crisp_finish"],
    ["open until a final nasal", "/ʃa.man/", "melodic_crisp_finish"],
    ["short with plosives", "/ka.ta/", "crisp_modern"],
    ["one closed syllable", "/kat/", "crisp_modern"],
    ["three syllables, closed inside", "/ɔɾ.d͡ʒo.mɔn/", "grand_resonant"],
    ["four syllables", "/pɔ.taɦ.ɦo.tep/", "grand_resonant"],
  ];
  for (const [name, ipa, expected] of cases) {
    test(name, () => assert.equal(analyzeVibe(ipa), expected));
  }
  test("the sweetness threshold is strict", () => {
    const metrics = {
      syllableCount: 2,
      openSyllableRatio: 1,
      sonorantRatio: 1,
      onlyLastSyllableMayClose: true,
      closesOnCleanConsonant: false,
    };
    assert.equal(mapToHumanVibe({ ...metrics, sweetnessIndex: 78.1 }), "soft_flowing");
    assert.equal(mapToHumanVibe({ ...metrics, sweetnessIndex: 78 }), "crisp_modern");
  });
});

describe("the real data", { skip: !fs.existsSync(path.join(process.cwd(), "data", "registers")) && "needs data/registers, not in this repository" }, () => {
  const dir = path.join(process.cwd(), "data", "registers");
  for (const file of fs.readdirSync(dir)) {
    test(`${file} derives a complete phonetic profile`, () => {
      const entry = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
      const phonetics = derivePhonetics(entry.phonetics);
      for (const profile of [phonetics.target, phonetics.source]) {
        assert.ok(profile.syllable_count > 0, profile.ipa);
        assert.equal(profile.skeleton.split(".").length, profile.syllable_count);
        assert.equal(profile.coda_types.length, profile.syllable_count);
      }
    });
  }
});
