import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import {
  CONFIDENCE_TIERS,
  computeConfidenceScore,
  deriveConfidence,
  tierForScore,
} from "./confidence.ts";

describe("tierForScore", () => {
  const boundaries: Array<[number, string]> = [
    [100, "established"],
    [90, "established"],
    [89, "probable"],
    [70, "probable"],
    [69, "conjectural"],
    [40, "conjectural"],
    [39, "disputed"],
    [15, "disputed"],
    [14, "spurious"],
    [0, "spurious"],
  ];
  for (const [score, tier] of boundaries) {
    test(`${score} is ${tier}`, () => assert.equal(tierForScore(score).tier, tier));
  }
  test("the tiers cover 0-100 with no gaps", () => {
    const ordered = [...CONFIDENCE_TIERS].reverse();
    assert.equal(ordered[0].min, 0);
    assert.equal(ordered[ordered.length - 1].max, 100);
    ordered.slice(1).forEach((tier, index) => assert.equal(tier.min, ordered[index].max + 1));
  });
});

describe("the rubric's profiles land in their tiers", () => {
  const cases = [
    {
      name: "solid laws, explicit attestation, unanimous",
      expected: "established",
      criteria: { phonological_regularity: "regular", attestation_status: "classical_textual", morphological_integrity: "standard_derivation", onomastic_precedent: true },
      consensus: "unanimous",
    },
    {
      name: "clean but missing the textual links",
      expected: "probable",
      criteria: { phonological_regularity: "regular", attestation_status: "reconstructed_only", morphological_integrity: "standard_derivation", onomastic_precedent: true },
      consensus: "majority_accepted",
    },
    {
      name: "competing theories on a reconstructed root",
      expected: "conjectural",
      criteria: { phonological_regularity: "conditioned_shift", attestation_status: "reconstructed_only", morphological_integrity: "analogical_extension", onomastic_precedent: false },
      consensus: "competing_hypotheses",
    },
    {
      name: "violates the expected sound shifts",
      expected: "disputed",
      criteria: { phonological_regularity: "irregular", attestation_status: "unattested", morphological_integrity: "analogical_extension", onomastic_precedent: false },
      consensus: "competing_hypotheses",
    },
    {
      name: "demonstrably false",
      expected: "spurious",
      criteria: { phonological_regularity: "ad_hoc", attestation_status: "unattested", morphological_integrity: "corrupted_stem", onomastic_precedent: false },
      consensus: "universally_rejected",
    },
  ] as const;
  for (const { name, expected, criteria, consensus } of cases) {
    test(name, () => assert.equal(deriveConfidence({ criteria, consensus_level: consensus }).tier, expected));
  }
});

describe("computeConfidenceScore", () => {
  const best = {
    phonological_regularity: "regular",
    attestation_status: "contemporary_epigraphic",
    morphological_integrity: "standard_derivation",
    onomastic_precedent: true,
  } as const;
  test("the strongest evidence scores exactly 100", () =>
    assert.equal(computeConfidenceScore(best, "unanimous"), 100));
  test("rejection caps the score, whatever the other evidence", () =>
    assert.equal(computeConfidenceScore(best, "universally_rejected"), 14));
  test("the weakest evidence scores above zero only through morphology", () =>
    assert.equal(
      computeConfidenceScore(
        { phonological_regularity: "ad_hoc", attestation_status: "unattested", morphological_integrity: "corrupted_stem", onomastic_precedent: false },
        "universally_rejected"
      ),
      3
    ));
});

describe("the real data", { skip: !fs.existsSync(path.join(process.cwd(), "data", "registers")) && "needs data/registers, not in this repository" }, () => {
  const dir = path.join(process.cwd(), "data", "registers");
  for (const file of fs.readdirSync(dir)) {
    test(`${file}: every etymology records its evidence`, () => {
      const entry = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
      for (const trajectory of entry.etymological_trajectories) {
        const { score, tier } = deriveConfidence(trajectory.confidence);
        assert.ok(Number.isInteger(score) && score >= 0 && score <= 100, trajectory.id);
        assert.ok(tier, trajectory.id);
      }
    });
  }
});
