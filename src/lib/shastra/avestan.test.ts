import assert from "node:assert/strict";
import { test } from "node:test";
import { SEPARATOR, TRANSCRIPTION, UnmappedLetters, avestanScript, transcriptionOf } from "./avestan.ts";

// The Avestan block's letters by their Unicode names (Unicode 17, U+10B00–U+10B35), which N3197R made mnemonic of
// Hoffmann and Forssman's transcription, beside that transcription: every letter, in code point order.
const BLOCK: Array<[string, string]> = [
  ["A", "a"], ["AA", "ā"], ["AO", "å"], ["AAO", "ā̊"], ["AN", "ą"], ["AAN", "ą̇"], ["AE", "ə"], ["AEE", "ə̄"],
  ["E", "e"], ["EE", "ē"], ["O", "o"], ["OO", "ō"], ["I", "i"], ["II", "ī"], ["U", "u"], ["UU", "ū"],
  ["KE", "k"], ["XE", "x"], ["XYE", "x́"], ["XVE", "xᵛ"], ["GE", "g"], ["GGE", "ġ"], ["GHE", "γ"], ["CE", "c"],
  ["JE", "j"], ["TE", "t"], ["THE", "ϑ"], ["DE", "d"], ["DHE", "δ"], ["TTE", "t̰"], ["PE", "p"], ["FE", "f"],
  ["BE", "b"], ["BHE", "β"], ["NGE", "ŋ"], ["NGYE", "ŋ́"], ["NGVE", "ŋᵛ"], ["NE", "n"], ["NYE", "ń"], ["NNE", "ṇ"],
  ["ME", "m"], ["HME", "m̨"], ["YYE", "ẏ"], ["YE", "y"], ["VE", "v"], ["RE", "r"], ["LE", "l"], ["SE", "s"],
  ["ZE", "z"], ["SHE", "š"], ["ZHE", "ž"], ["SHYE", "š́"], ["SSHE", "ṣ̌"], ["HE", "h"],
];

test("each of the block's 54 letters is its transcription's, in code point order", () => {
  assert.equal(BLOCK.length, 54);
  BLOCK.forEach(([, latin], index) => {
    const letter = String.fromCodePoint(0x10b00 + index);
    assert.equal(avestanScript(latin), letter, `${latin} should be U+${(0x10b00 + index).toString(16).toUpperCase()}`);
    assert.equal(TRANSCRIPTION.get(letter), latin.normalize("NFC"));
  });
});

test("words as Wikipedia writes them in Avestan script", () => {
  // The Ashem Vohu's and the Ahuna Vairya's names on their Wikipedia pages.
  assert.equal(avestanScript("aṣ̌əm vohū"), "𐬀𐬴𐬆𐬨 𐬬𐬊𐬵𐬏");
  assert.equal(avestanScript("ahuna vairiia"), "𐬀𐬵𐬎𐬥𐬀 𐬬𐬀𐬌𐬭𐬌𐬌𐬀");
});

test("CAB's transcription: dots as the word separator, ii and uu as two letters, its other spellings", () => {
  assert.equal(avestanScript("yaϑā. ahū. vairiiō."), `𐬫𐬀𐬚𐬁${SEPARATOR} 𐬀𐬵𐬏${SEPARATOR} 𐬬𐬀𐬌𐬭𐬌𐬌𐬋${SEPARATOR}`);
  // A compound's members are parted by the same dot, without a space.
  assert.equal(avestanScript("haiϑiiā.varəštąm."), `𐬵𐬀𐬌𐬚𐬌𐬌𐬁${SEPARATOR}𐬬𐬀𐬭𐬆𐬱𐬙𐬄𐬨${SEPARATOR}`);
  // ɱ is m̨, ṯ is t̰, θ is ϑ, č is c, ŋ´ is ŋ́.
  assert.equal(avestanScript("aɱāi."), avestanScript("am̨āi."));
  assert.equal(avestanScript("imaṯ."), avestanScript("imat̰."));
  assert.equal(avestanScript("θβā."), avestanScript("ϑβā."));
  assert.equal(avestanScript("hača."), avestanScript("haca."));
  assert.equal(avestanScript("xā̊ŋ´hāt̰."), avestanScript("xā̊ŋ́hāt̰."));
  // Precomposed and decomposed letters alike.
  assert.equal(avestanScript("ā̊".normalize("NFC")), "𐬃");
  assert.equal(avestanScript("xᵛarənō. vaŋᵛhīm."), `𐬓𐬀𐬭𐬆𐬥𐬋${SEPARATOR} 𐬬𐬀𐬤𐬵𐬍𐬨${SEPARATOR}`);
});

test("the editors' marks stay out of the script", () => {
  assert.equal(avestanScript("+ratufritiš. ⁺araōδat̰. xᵛafnāδa.* zi.† ˣmaēši."), avestanScript("ratufritiš. araōδat̰. xᵛafnāδa. zi. maēši."));
  assert.equal(avestanScript("uštā. kahmāicīt̰. {= Y. ,ab}"), avestanScript("uštā. kahmāicīt̰."));
  assert.equal(avestanScript("15yat̰. yauuō."), avestanScript("yat̰. yauuō."));
  assert.equal(avestanScript("[hūxtaca. <u.> (+vā.), daēnē,."), avestanScript("hūxtaca. u. vā. daēnē."));
  assert.equal(avestanScript("ā-vahištāt̰."), avestanScript("ā.vahištāt̰."));
  assert.equal(avestanScript("aϑa. X. vīsat̰."), `𐬀𐬚𐬀${SEPARATOR} … 𐬬𐬍𐬯𐬀𐬝${SEPARATOR}`);
  assert.equal(avestanScript("haōmą.. āuuaēδaiiamahi."), avestanScript("haōmą. āuuaēδaiiamahi."));
});

test("it reads back as the transcription, and a letter it doesn't know is an error", () => {
  const line = "ahunəm. vairīm. yazamaide. aṣ̌əm. vahištəm. sraēštəm. aməṣ̌əm. spəṇtəm. yazamaide.";
  assert.equal(transcriptionOf(avestanScript(line)), line.normalize("NFC"));
  assert.throws(() => avestanScript("ahūnwar"), UnmappedLetters);
  // A mark left without its letter (CAB's ̇ezi once) is an error too, not dropped.
  assert.throws(() => avestanScript("̇ezi."), UnmappedLetters);
});
