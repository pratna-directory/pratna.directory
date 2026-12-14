import assert from "node:assert/strict";
import { test } from "node:test";
import { devaToBeng, devaToIast, showSanskrit, withVaMode } from "./indic.ts";

const ZWNJ = "‌";

test("Devanagari becomes Bengali script, with ৱ for व and য় after a vowel", () => {
  assert.equal(devaToBeng("नारायणं नमस्कृत्य"), "নারায়ণং নমস্কৃত্য");
  assert.equal(devaToBeng("वेद सर्व स्वस्ति विद्या"), "ৱেদ সর্ৱ স্ৱস্তি ৱিদ্যা");
  assert.equal(devaToBeng("ययौ समय"), "যয়ৌ সময়");
  assert.equal(devaToBeng("ॐ सोऽहम् । ॥ १२ ॥"), "ওঁ সোঽহম্ । ॥ ১২ ॥");
  assert.equal(devaToBeng("<br>text"), "<br>text");
});

test("ta with a hasanta is ৎ unless the next letter is one ta joins with, as Aksharamukha writes it", () => {
  assert.equal(devaToBeng("अब्रवीत् । तत्पर उत्कल युयुत्सवः"), "অব্রৱীৎ । তৎপর উৎকল যুয়ুৎসৱঃ");
  assert.equal(devaToBeng("तत्श्रुत्वा उत्षण्ड तत्हि"), "তৎশ্রুত্ৱা উৎষণ্ড তৎহি");
  assert.equal(devaToBeng("पत्नी आत्मा सत्त्व पुत्रः तत्र उत्थित त्वम् उत्ल"), "পত্নী আত্মা সত্ত্ৱ পুত্রঃ তত্র উত্থিত ত্ৱম্ উত্ল");
  assert.equal(devaToBeng("उदीरयेत्<br>"), "উদীরয়েৎ<br>");
});

test("ya stays য after an anusvara, as Bengali spells সংযম", () => {
  assert.equal(devaToBeng("संयम संयोगः समय"), "সংযম সংযোগঃ সময়");
});

test("in the middle mode, ba-phala after ম and ব stays joined, as Aksharamukha keeps it", () => {
  assert.equal(withVaMode(devaToBeng("अम्बा सम्बन्ध अब्ब"), "mixed"), "অম্বা সম্বন্ধ অব্ব");
  // va heading a conjunct keeps ৱ, so vva and bba stay apart
  assert.equal(withVaMode(devaToBeng("सव्व"), "mixed"), "সৱ্ব");
});

test("the three ways of writing व", () => {
  // ৱ standing alone; va under a reph; va as the lower part of a conjunct; a real ba-phala; va heading a conjunct.
  const stored = devaToBeng("वेद सर्व स्वस्ति उद्बोध व्याघ्र दुर्बल शब्द");
  assert.equal(stored, "ৱেদ সর্ৱ স্ৱস্তি উদ্বোধ ৱ্যাঘ্র দুর্বল শব্দ");
  assert.equal(withVaMode(stored, "va"), stored);
  assert.equal(withVaMode(stored, "mixed"), `ৱেদ সর্ৱ স্বস্তি উদ্${ZWNJ}বোধ ৱ্যাঘ্র দুর্বল শব্দ`);
  assert.equal(withVaMode(stored, "ba"), "বেদ সর্ব স্বস্তি উদ্বোধ ব্যাঘ্র দুর্বল শব্দ");
  // ব for va, and Unicode 18's alternate bargiya ba for ba, in conjuncts too.
  assert.equal(withVaMode(stored, "altba"), "বেদ সর্ব স্বস্তি উদ্\u{11DF1}োধ ব্যাঘ্র দুর্\u{11DF1}ল শ\u{11DF1}্দ");
  // A cluster ending in va, with ra inside it rather than as a reph: ra-hasanta after a hasanta isn't a reph.
  assert.equal(withVaMode(devaToBeng("त्र्व"), "mixed"), "ত্র্ব");
});

test("Devanagari becomes IAST", () => {
  assert.equal(devaToIast("धर्मक्षेत्रे कुरुक्षेत्रे समवेता युयुत्सवः"), "dharmakṣetre kurukṣetre samavetā yuyutsavaḥ");
  assert.equal(devaToIast("नारायणं नमस्कृत्य नरं चैव नरोत्तमम् ।"), "nārāyaṇaṃ namaskṛtya naraṃ caiva narottamam |");
  assert.equal(devaToIast("सोऽहम् १२"), "so'ham 12");
});

test("the Ṛgveda's accent marks become IAST accents: acute on the udātta, grave on an independent svarita", () => {
  // RV 1.1.1: the unmarked syllable after a stroke below is the udātta; after a stroke above, unmarked is unaccented.
  assert.equal(
    devaToIast("अ॒ग्निमी॑ळे पु॒रोहि॑तं य॒ज्ञस्य॑ दे॒वमृ॒त्विजं॑ । होता॑रं रत्न॒धात॑मं ॥"),
    "agnímīḷe puróhitaṃ yajñásya devámṛtvíjaṃ | hótāraṃ ratnadhā́tamaṃ ||"
  );
  // RV 10.191.4: unaccented syllables after a svarita stay so until the next stroke below.
  assert.equal(devaToIast("आकू॑तिः समा॒ना हृद॑यानि वः"), "ā́kūtiḥ samānā́ hṛ́dayāni vaḥ");
  // A svarita with no udātta before it, and the kampa sign १ before an udātta; the acute sits on a diphthong's i.
  assert.equal(devaToIast("दू॒त्यं॑ म॒क्ष्वि१॒॑त्था दे॒वैः"), "dūtyàṃ makṣvìtthā́ devaíḥ");
  // In a padapāṭha ऽ joins a compound's members.
  assert.equal(devaToIast("पु॒रःऽहि॑तम् । र॒त्न॒ऽधात॑मम्", true), "puráḥ-hitam | ratna-dhā́tamam");
  assert.equal(devaToIast("सोऽहम्"), "so'ham");
  // Numbers stay numbers.
  assert.equal(devaToIast("॥ १ ॥"), "|| 1 ||");
});

test("showSanskrit picks the script", () => {
  assert.equal(showSanskrit("वेद", "deva", "va"), "वेद");
  assert.equal(showSanskrit("वेद", "iast", "va"), "veda");
  assert.equal(showSanskrit("वेद", "beng", "ba"), "বেদ");
  assert.equal(showSanskrit("अनन्त [6=116]", "beng", "va"), "অনন্ত [৬=১১৬]");
  assert.equal(showSanskrit("अनन्त [6=116]", "deva", "va"), "अनन्त [६=११६]");
  assert.equal(devaToBeng("एळको"), "এল়কো");
});

test("ya beginning a conjunct stays য, as in শয্যা", () => {
  assert.equal(devaToBeng("शय्या"), "শয্যা");
  assert.equal(devaToBeng("निय्याति"), "নিয্যাতি");
  // After a vowel elsewhere it's still য়.
  assert.equal(devaToBeng("आयुसा"), "আয়ুসা");
});
