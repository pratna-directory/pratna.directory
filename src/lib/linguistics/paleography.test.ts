import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import {
  EGYPTIAN_WORD_LAYOUTS,
  flattenSigns,
  formatBidiChain,
  mdcToQuadratLayout,
  mdcToUnicodeQuadrats,
  parseMdc,
  resolveArabicScript,
  textDirection,
  tlaLemmaUrl,
} from "./paleography.ts";

const P = "\u{132AA}"; // Q3
const T = "\u{133CF}"; // X1
const H = "\u{1339B}"; // V28
const V = "\u{13430}";
const J = "\u{13431}";
const B = "\u{13437}";
const E = "\u{13438}";

describe("resolveArabicScript", () => {
  test("Persian and Urdu are Nastaliq", () => {
    assert.equal(resolveArabicScript("fa"), "Aran");
    assert.equal(resolveArabicScript("ur", "Arab"), "Aran");
  });
  test("the Aran tag alone is Nastaliq", () => assert.equal(resolveArabicScript(undefined, "Aran"), "Aran"));
  test("Arabic is Naskh", () => assert.equal(resolveArabicScript("ar", "Arab"), "Arab"));
  test("other scripts are left alone", () => assert.equal(resolveArabicScript("sa", "Deva"), null));
});

describe("parseMdc", () => {
  test("phonetic values are case-sensitive", () => {
    const [lower] = parseMdc("h").nodes;
    const [upper] = parseMdc("H").nodes;
    assert.deepEqual(lower.kind === "sign" && lower.code, "O4");
    assert.deepEqual(upper.kind === "sign" && upper.code, "V28");
  });
  test("* binds tighter than :", () => {
    const [node] = parseMdc("p:t*H").nodes;
    assert.equal(node.kind, "stack");
    assert.ok(node.kind === "stack" && node.children[1].kind === "row");
  });
  test("parentheses override precedence", () => {
    const [node] = parseMdc("(p:t)*H").nodes;
    assert.equal(node.kind, "row");
    assert.ok(node.kind === "row" && node.children[0].kind === "stack");
  });
  test("- separates quadrats", () => assert.equal(parseMdc("U7:r-i-i:A1").nodes.length, 3));
  test("Gardiner codes resolve, with the Aa series in any case", () => {
    assert.equal(flattenSigns(parseMdc("A1").nodes), "\u{13000}");
    assert.equal(flattenSigns(parseMdc("Aa1").nodes), flattenSigns(parseMdc("AA1").nodes));
    assert.equal(flattenSigns(parseMdc("x").nodes), flattenSigns(parseMdc("Aa1").nodes));
  });
  test("cartouches group their contents", () => {
    const { nodes } = parseMdc("<-i-mn:n->");
    assert.equal(nodes.length, 1);
    assert.equal(nodes[0].kind, "cartouche");
  });
  test("unknown signs are reported, not dropped", () => {
    const { nodes, unknownSigns } = parseMdc("p-ZZ99-t");
    assert.deepEqual(unknownSigns, ["ZZ99"]);
    assert.equal(nodes.length, 3);
  });
  test("malformed input doesn't throw", () => {
    for (const input of ["", ":", "p:", "*t", "(p", "p)", "<", ">", "---"]) {
      assert.doesNotThrow(() => parseMdc(input), input);
    }
  });
});

describe("mdcToUnicodeQuadrats", () => {
  test("a nested group gets explicit segment controls", () => {
    assert.equal(mdcToUnicodeQuadrats("p:t*H"), `${P}${V}${B}${T}${J}${H}${E}`);
  });
  test("a flat stack needs no segments", () => assert.equal(mdcToUnicodeQuadrats("p:t"), `${P}${V}${T}`));
  test("separate quadrats have no joiner between them", () =>
    assert.equal(mdcToUnicodeQuadrats("p-t"), `${P}${T}`));
  test("the prompt's example encodes", () => {
    assert.ok(mdcToUnicodeQuadrats("U7:r-i-i:A1").includes(V));
  });
});

describe("mdcToQuadratLayout", () => {
  test("a stack shares its height", () => {
    const [layout] = mdcToQuadratLayout("p:t");
    assert.ok(layout.kind === "stack" && layout.children.every((child) => child.scale === 0.5));
  });
  test("a lone sign keeps full size", () => {
    const [layout] = mdcToQuadratLayout("p");
    assert.equal(layout.scale, 1);
  });
  test("a row inside a stack isn't shrunk twice", () => {
    const [layout] = mdcToQuadratLayout("p:t*H");
    assert.ok(layout.kind === "stack");
    const row = layout.kind === "stack" ? layout.children[1] : null;
    assert.ok(row?.kind === "row" && row.children.every((child) => child.scale === 1));
  });
});

describe("Egyptian data", () => {
  test("every word layout has exactly the signs of its key", () => {
    for (const [word, mdc] of Object.entries(EGYPTIAN_WORD_LAYOUTS)) {
      const parsed = parseMdc(mdc);
      assert.deepEqual(parsed.unknownSigns, [], mdc);
      assert.equal(flattenSigns(parsed.nodes), word, mdc);
    }
  });
  test("every stored mdc_string matches its form and Gardiner codes", { skip: !fs.existsSync(path.join(process.cwd(), "data", "registers")) && "needs data/registers, not in this repository" }, () => {
    const dir = path.join(process.cwd(), "data", "registers");
    for (const file of fs.readdirSync(dir)) {
      const entry = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
      for (const trajectory of entry.etymological_trajectories) {
        for (const node of trajectory.transmission_path) {
          const detail = node.paleographic_detail;
          if (!detail?.mdc_string) continue;
          const flat = flattenSigns(parseMdc(detail.mdc_string).nodes);
          assert.equal(flat, node.form, `${file}: ${detail.mdc_string}`);
          if (detail.gardiner_codes) {
            const fromCodes = flattenSigns(parseMdc(detail.gardiner_codes.join("-")).nodes);
            assert.equal(flat, fromCodes, `${file}: ${detail.gardiner_codes.join(" ")}`);
          }
        }
      }
    }
  });
});

describe("direction", () => {
  test("detects direction from the first letter", () => {
    assert.equal(textDirection("*mrgás"), "ltr");
    assert.equal(textDirection("مرغ"), "rtl");
    assert.equal(textDirection("𐭬𐭥𐭫𐭥"), "rtl");
    assert.equal(textDirection("মোরগ"), "ltr");
    assert.equal(textDirection("(مرغ)"), "rtl");
  });
  test("a mixed chain isolates each step", () => {
    const chain = formatBidiChain(["*mrgás", "𐭬𐭥𐭫𐭥", "مرغ", "মোরগ"]);
    assert.equal(
      chain,
      "⁦⁦*mrgás⁩‎ → ‎⁧𐭬𐭥𐭫𐭥⁩‎ → ‎⁧مرغ⁩‎ → ‎⁦মোরগ⁩⁩"
    );
  });
});

describe("tlaLemmaUrl", () => {
  test("drops a leading W", () =>
    assert.equal(tlaLemmaUrl("W400157"), "https://thesaurus-linguae-aegyptiae.de/lemma/400157"));
  test("rejects anything that isn't an ID", () => assert.equal(tlaLemmaUrl("../etc"), null));
});
