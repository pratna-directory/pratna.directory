import assert from "node:assert/strict";
import { test } from "node:test";
import { gurmukhiTo, layersOf, tamilTo, tibetanTo, transliterate } from "./translit.ts";
import type { ShastraVersion } from "./types.ts";

// The expected outputs are Aksharamukha's own, from its public API (aksharamukha-plugin.appspot.com/api/public), which
// the port matched on 342 lines of the Tirukkuṟaḷ, the Tolkāppiyam and the Guru Granth Sahib.
test("Tamil into Bengali script and ISO 15919, as Aksharamukha writes them", () => {
  const kural = "அகர முதல எழுத்தெல்லாம் ஆதி<br>பகவன் முதற்றே உலகு.";
  assert.equal(tamilTo(kural, "latn"), "akara mutala eḻuttellām āti<br>pakavaṉ mutaṟṟē ulaku.");
  // ழ ষ়, ற র়, ன ন়; a final consonant keeps its hasanta; வ is ব; Tamil's full stop is a danda.
  assert.equal(tamilTo(kural, "beng"), "অকর মুতল এষ়ুত্তেল্লাম্ আতি<br>পকবন়্ মুতর়্র়ে উলকু।");
  assert.equal(tamilTo("குறள் கடவுள் வாழ்த்து தாய் நம்பி ஔவை ஸ்ரீ ஃ", "beng"), "কুর়ল়্ কটবুল়্ বাষ়্ত্তু তায়্ নম্পি ঔবৈ শ্রী ঃ");
});

test("Gurmukhi into Bengali script and ISO 15919, as Aksharamukha writes them", () => {
  const mul = "ੴ ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ ਨਿਰਭਉ ਨਿਰਵੈਰੁ ਅਕਾਲ ਮੂਰਤਿ ਅਜੂਨੀ ਸੈਭੰ ਗੁਰ ਪ੍ਰਸਾਦਿ ॥";
  assert.equal(gurmukhiTo(mul, "beng"), "ওঁ সতি নামু করতা পুরখু নিরভউ নিরবৈরু অকাল মূরতি অজূনী সৈভং গুর প্রসাদি ॥");
  // Every consonant without a sign has its a; a vowel after a apart (a:u); ੴ as ōṁ.
  assert.equal(gurmukhiTo(mul, "latn"), "ōṁ sati nāmu karatā purakhu nirabha:u niravairu akāla mūrati ajūnī saibhaṁ gura prasādi ..");
  // Addak as the consonant doubled, an aspirate after its plain letter; the bindi before a stop as its nasal.
  assert.equal(gurmukhiTo("ਪੱਥਰ ਸ਼ਬਦ ਖ਼ੁਦਾ ਆਂਖ; ਸੱਚ ॥ ੧ ॥", "beng"), "পত্থর শবদ খ়ুদা আঙ্খ; সচ্চ ॥ ১ ॥");
  assert.equal(gurmukhiTo("ਪੱਥਰ ਸ਼ਬਦ ਖ਼ੁਦਾ ਆਂਖ; ਸੱਚ ॥ ੧ ॥", "latn"), "patthara śabada k͟hudā āṁkha; sacca .. 1 ..");
});

test("Layers for Tamil, Gurmukhi and Sanskrit originals, none for translations or other scripts", () => {
  const version = (id: string, script: string, extra: Partial<ShastraVersion> = {}): ShastraVersion => ({
    id,
    lang: id,
    script,
    direction: "ltr",
    label: { bn: id, en: id },
    edition: { bn: "", en: "" },
    source: "",
    license: { bn: "", en: "" },
    original: true,
    ...extra,
  });
  const ids = (versions: ShastraVersion[]) => layersOf(versions).map((layer) => layer.id);
  assert.deepEqual(ids([version("ta", "Taml"), version("en", "Latn", { original: false })]), ["ta~beng", "ta~latn"]);
  assert.deepEqual(ids([version("pa", "Guru")]), ["pa~beng", "pa~latn"]);
  assert.deepEqual(ids([version("sa", "Deva", { sanskrit: true })]), ["sa~other"]);
  assert.deepEqual(ids([version("he", "Hebr")]), []);
  assert.ok(layersOf([version("ta", "Taml")]).every((layer) => layer.hidden && layer.layer?.of === "ta"));
});

// Tibetan's port matched the same API on all 557 Tibetan lines of the Caryāpada.
test("Tibetan in Bengali script, by Aksharamukha's rules: letter by letter, each syllable apart", () => {
  // Prefixes and suffixes are written, as Aksharamukha reads the script as Indic.
  assert.equal(tibetanTo("བསམ་གཏན", "beng"), "বসম গতন");
  // A subjoined letter is a conjunct; a reduced ya too.
  assert.equal(tibetanTo("ཀྱི", "beng"), "ক্যি");
  assert.equal(tibetanTo("སྒྲ", "beng"), "স্গ্র");
  // Tibetan's own letters as Aksharamukha maps them: ཅ ཆ ཇ as ca, cha, ja; ཞ as jha with a nukta; འ as a.
  assert.equal(tibetanTo("ཅིག་ཆེན་ཞུགས་འབྱོར", "beng"), "চিগ ছেন ঝ়ুগস অব্যোর");
  assert.equal(tibetanTo("ཨོཾ", "beng"), "ওং");
  // Precomposed vowels as their parts, and the shad as a danda.
  assert.equal(tibetanTo("ཀཱི།", "beng"), "কী।");
});

test("Geʿez in roman letters, the sixth order's vowel guessed", () => {
  // Genesis 1:1: the sixth order silent at a word's end and between a vowel and a vowelled letter.
  assert.equal(transliterate("Ethi", "በቀዳሚ ፡ ገብረ ፡ እግዚአብሔር ፡ ሰማየ ፡ ወምድረ ።", "latn"), "bäqädami gäbrä ʾǝgziʾäbḥer sämayä wämǝdrä.");
  // Labiovelars, a fourth-order labialised letter, numerals.
  assert.equal(transliterate("Ethi", "ኰሉ፡ ሏ፡ ፳ወ፩፡ ፻፲", "latn"), "kʷälu lʷa 20wä1 110");
});
