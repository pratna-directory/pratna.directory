import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import type { ContextModel } from "./context.ts";
import { asReading, candidatesOf, cuneiformText, fromCuneiform, keysOf, lookup, nameOf, readingsOf, signByName, toCuneiform, wordText, type CuneifyData } from "./cuneify.ts";

// The sign list and context model are built into public/unicode (npm run unicode), which this repository leaves out.
const SIGNS = new URL("../../../public/unicode/cuneiform/signs.json", import.meta.url);
const NO_DATA = !fs.existsSync(SIGNS) && "needs public/unicode/cuneiform (npm run unicode)";
const data = (NO_DATA ? {} : JSON.parse(fs.readFileSync(SIGNS, "utf8"))) as CuneifyData;
const cuneiform = (text: string) => cuneiformText(toCuneiform(data, text));
const model = (NO_DATA ? {} : JSON.parse(fs.readFileSync(new URL("../../../public/unicode/cuneiform/context.json", import.meta.url), "utf8"))) as ContextModel;
const back = (text: string, lang: "akk" | "sux", context: ContextModel | null) =>
  fromCuneiform(data, cuneiform(text), lang, context).map((line) => line.map((word) => wordText(word.filter((sign) => !sign.covered).map((sign) => sign.reading))).join(" "))[0];

test("a reading is spelled as the sign list spells it, from ASCII, Unicode or accents", { skip: NO_DATA }, () => {
  assert.equal(keysOf("ša₂")[0], "ša2");
  assert.equal(keysOf("sza2")[0], "ša2");
  assert.equal(keysOf("á")[0], "a2");
  assert.equal(keysOf("ĝeš")[0], "ŋeš");
  assert.equal(keysOf("jesz")[0], "ŋeš");
  assert.equal(keysOf("ḫu")[0], "hu");
  // ng is ĝ, but engur keeps it as a second spelling.
  assert.deepEqual(keysOf("engur"), ["eŋur", "engur"]);
});

test("the Standard Babylonian epic's first words, ASCII or Unicode, give the same signs", { skip: NO_DATA }, () => {
  assert.equal(cuneiform("ša₂ nag-ba i-mu-ru"), "𒃻 𒅘𒁀 𒄿𒈬𒊒");
  assert.equal(cuneiform("sza2 nag-ba i-mu-ru"), "𒃻 𒅘𒁀 𒄿𒈬𒊒");
  assert.equal(cuneiform("ša"), "𒊭");
});

test("determinatives, logograms with full stops, numbers", { skip: NO_DATA }, () => {
  assert.equal(cuneiform("{d}en-lil₂"), "𒀭𒂗𒆤");
  assert.equal(cuneiform("E₂.GAL"), "𒂍𒃲");
  assert.equal(cuneiform("3(diš)"), "𒐈");
  assert.equal(cuneiform("12"), "𒌋𒈫");
});

test("restored signs are marked lost; x and … are gaps", { skip: NO_DATA }, () => {
  const [line] = toCuneiform(data, "[ša₂] nag-[ba] x …");
  assert.equal(line[0][0].lost, true);
  assert.equal(line[1][0].lost, false);
  assert.equal(line[1][1].lost, true);
  assert.equal(line[2][0].status, "gap");
  assert.equal(line[3][0].status, "gap");
});

test("compounds by Unicode's names, and a reading with an unknown index by its sign", { skip: NO_DATA }, () => {
  assert.equal(signByName(data, "KA×BAD"), String.fromCodePoint(0x1215c));
  assert.equal(lookup(data, "KAxBAD").options[0], String.fromCodePoint(0x1215c));
  assert.equal(signByName(data, "|A.IGI|"), "𒀀𒅆");
  assert.equal(cuneiform("šeₓ(|A.IGI|)"), "𒀀𒅆");
});

test("eBL's readings that the sign list lacks, as eBL's sign list gives them", { skip: NO_DATA }, () => {
  assert.equal(lookup(data, "qet").options[0], "𒆤");
  assert.equal(lookup(data, "gel₂").options[0], "𒆸");
  assert.equal(lookup(data, "buru₅").options[0], "𒉅");
});

test("ETCSL's readings the sign list lacks, as OSL and ePSD2 give them", { skip: NO_DATA }, () => {
  assert.equal(lookup(data, "umme").options[0], "𒌝𒈨");
  assert.equal(lookup(data, "iškila").options[0], "𒊯");
  assert.equal(lookup(data, "saman₂").options[0], "𒂠𒁍𒉣𒂠𒌅");
  assert.equal(lookup(data, "ENxKAR2").options[0], "𒂙");
  assert.equal(lookup(data, "IGIxA").status, "unencoded");
  assert.equal(toCuneiform(data, "šeₓ(IGIxA)")[0][0][0].status, "unencoded");
});

test("an unknown reading says so; one of a sign Unicode lacks says that", { skip: NO_DATA }, () => {
  assert.equal(lookup(data, "qqq").status, "unknown");
  assert.equal(lookup(data, data.unencoded.find((key) => !data.readings[key])!).status, "unencoded");
});

test("reading cuneiform: likeliest readings, determinatives by position, numbers, names", { skip: NO_DATA }, () => {
  const [[name]] = fromCuneiform(data, "𒀭𒂗𒆤", "akk");
  // Oracc's Akkadian reads EN and LIL₂ as logograms more often than as syllables.
  assert.deepEqual(
    name.map((sign) => sign.reading),
    ["{d}", "EN", "LIL₂"]
  );
  assert.equal(wordText(name.map((sign) => sign.reading)), "{d}EN.LIL₂");
  assert.equal(wordText(["DUMU", "MEŠ", "šu"]), "DUMU.MEŠ-šu");
  assert.ok(name[1].options.some((option) => option.reading === "en"));
  // Alone, 𒀭 is its likeliest reading, and its other readings are offered.
  const [[[alone]]] = fromCuneiform(data, "𒀭", "akk");
  assert.equal(alone.rule, undefined);
  assert.ok(alone.options.some((option) => option.reading === "an"));
  assert.ok(alone.options.some((option) => option.reading === "il₃"));
  assert.equal(nameOf(data, "𒀭"), "AN");
  const [[[three]]] = fromCuneiform(data, "𒐈", "akk");
  assert.equal(three.reading, "3(diš)");
});

test("transliteration to cuneiform and back gives the readings again only where they're the likeliest", { skip: NO_DATA }, () => {
  const back = (text: string) => fromCuneiform(data, cuneiform(text), "akk").map((line) => line.map((word) => wordText(word.map((sign) => sign.reading))).join(" "))[0];
  assert.equal(back("a-na i-na ša₂"), "a-na i-na ša₂");
  // 𒅘 is more often nak than nag: the reader has to choose.
  assert.equal(back("nag-ba"), "nak-ba");
});

test("read by its neighbours, a sign takes the reading its word needs, where alone it takes its commonest", { skip: NO_DATA }, () => {
  assert.equal(back("ša₂ nag-ba i-mu-ru", "akk", null), "ša₂ nak-ba i-mu-ru");
  assert.equal(back("ša₂ nag-ba i-mu-ru", "akk", model), "ša₂ nag-ba i-mu-ru");
  assert.equal(back("{d}UTU", "akk", null), "{d}UD");
  assert.equal(back("{d}UTU", "akk", model), "{d}UTU");
  assert.equal(back("lu₂-ulu₃ diĝir-ra-na", "sux", model), "lu₂-ulu₃ diĝir-ra-na");
});

test("each reading read by its neighbours has a probability; a word's first sign's add up to one", { skip: NO_DATA }, () => {
  const [[word]] = fromCuneiform(data, cuneiform("nag-ba"), "akk", model);
  for (const sign of word) {
    assert.equal(sign.rule, "context");
    const total = sign.options.reduce((sum, option) => sum + (option.probability ?? 0), 0);
    assert.ok(total <= 1 + 1e-6);
  }
  const first = word[0].options.reduce((sum, option) => sum + (option.probability ?? 0), 0);
  assert.ok(Math.abs(first - 1) < 1e-6);
});

test("signs read together as one: a name of seven signs, a determinative of two", { skip: NO_DATA }, () => {
  const [[, name]] = fromCuneiform(data, cuneiform("lugal-e {d}gilgameš₂"), "sux", model);
  assert.equal(name[1].reading, "gilgameš₂");
  assert.equal(name[1].length, 7);
  assert.ok(name.slice(2).every((sign) => sign.covered));
  assert.equal(back("lugal-e {d}gilgameš₂", "sux", model), "lugal-e {d}gilgameš₂");
  assert.equal(back("{id₂}buranun-na", "sux", model), "{id₂}buranun-na");
});

test("only readings are offered: no sign forms, compounds by their parts, or names; numbers spelled one way", { skip: NO_DATA }, () => {
  assert.equal(asReading("MA@g"), null);
  assert.equal(asReading("TA~t"), null);
  assert.equal(asReading("|A.BI|"), null);
  assert.equal(asReading("ZI&ZI"), null);
  assert.equal(asReading("Nibru"), null);
  assert.equal(asReading("1(U)"), "1(u)");
  assert.equal(asReading("1/2(disz)"), "1/2(diš)");
  assert.equal(asReading("1(BUR₃)"), "1(bur₃)");
  assert.equal(asReading("sumunₓ(AB₂.TUG₂)"), "sumunₓ(AB₂.TUG₂)");
  assert.equal(asReading("DUMU.MEŠ"), "DUMU.MEŠ");
  assert.equal(asReading("{d}"), "{d}");
  const reading = (each: string) => !/[@~|&%+]/.test(each) && !(/\p{Lu}/u.test(each.replace(/ₓ\(.*\)$/, "")) && /\p{Ll}/u.test(each.replace(/ₓ\(.*\)$/, "")));
  for (const lang of ["akk", "sux"] as const)
    for (const sign of Object.keys(data[lang])) {
      for (const each of readingsOf(data, sign, lang)) assert.ok(reading(each.reading), `${lang} ${sign}: ${each.reading}`);
      for (const each of candidatesOf(data, sign, lang, model)) assert.ok(reading(each.reading), `${lang} ${sign}: ${each.reading}`);
    }
});
