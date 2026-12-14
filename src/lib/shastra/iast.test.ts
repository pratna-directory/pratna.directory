import assert from "node:assert/strict";
import { test } from "node:test";
import { iastToDeva } from "./iast.ts";
import { devaToIast, showSanskrit } from "./indic.ts";

test("IAST becomes Devanagari, with words joined as Devanagari editions join them", () => {
  assert.equal(iastToDeva("nārāyaṇaṃ namaskṛtya naraṃ caiva narottamam |"), "नारायणं नमस्कृत्य नरं चैव नरोत्तमम् ।");
  // A final consonant runs into the next word; an avagraha takes no space; a final consonant before a danda keeps
  // its virama.
  assert.equal(iastToDeva("tato jayam udīrayet //"), "ततो जयमुदीरयेत् ॥");
  assert.equal(iastToDeva("so 'jñānatamonudāya"), "सोऽज्ञानतमोनुदाय");
  // Aspirates, ś, ṅ, ñ, the vowels, and GRETIL's ring-below r̥.
  assert.equal(iastToDeva("bhaviṣyati śaṅkhaś cañcalaḥ kr̥tvā pitṝn kḷpta aiśvarya"), "भविष्यति शङ्खश्चञ्चलः कृत्वा पितॄन्कॢप्त ऐश्वर्य");
});

test("accented IAST becomes the Ṛgveda's marks", () => {
  // AVŚ 1.3.4a, a half-verse from GRETIL.
  assert.equal(iastToDeva("vidmā́ śarásya pitáraṃ candráṃ śatávr̥ṣṇyaṃ", true), "वि॒द्मा श॒रस्य॑ पि॒तरं॑ च॒न्द्रं श॒तवृ॑ष्ण्यं");
  // A vowel at the start before any accent takes the stroke below; r before vocalic r writes it as a letter.
  assert.equal(iastToDeva("pū́rvebhir ŕ̥ṣibhiḥ", true), "पूर्वे॑भि॒र्ऋषि॑भिः");
  // An independent svarita right before an udātta takes the kampa sign.
  assert.equal(iastToDeva("makṣvìtthā́", true), "म॒क्ष्वि१॒॑त्था");
});

test("the Ṛgveda round-trips through IAST", () => {
  for (const verse of [
    "अ॒ग्निमी॑ळे पु॒रोहि॑तं य॒ज्ञस्य॑ दे॒वमृ॒त्विजं॑ । होता॑रं रत्न॒धात॑मं ॥",
    "स॒मा॒नी व॒ आकू॑तिः समा॒ना हृद॑यानि वः । स॒मा॒नम॑स्तु वो॒ मनो॒ यथा॑ वः॒ सुस॒हास॑ति ॥",
    "यो रा॒यो॒३॒॑वनि॑र्म॒हान्त्सु॑पा॒रः सु॑न्व॒तः सखा॑ । तस्मा॒ इंद्रा॑य गायत ॥",
  ])
    assert.equal(iastToDeva(devaToIast(verse), true), verse);
});

test("IAST shows the Sāmaveda's numerals as small figures and the gomukha anusvāra as ṃ", () => {
  assert.equal(devaToIast("अ꣢ग्न꣣ आ꣡ या꣢हि"), "a²gna³ ā¹ yā²hi");
  assert.equal(devaToIast("य꣣ज्ञा꣢ना꣣ꣳ"), "ya³jñā²nā³ṃ");
  assert.equal(devaToIast("माघशᳪसो"), "māghaśaṃso");
});

test("a stretch without accents stays unaccented both ways, as in partly accented saṃhitās", () => {
  // The Kapiṣṭhala-Kaṭha: no accent in the source, so no marks, and no acutes read back.
  assert.equal(iastToDeva("iṣe tvorje tvā / vāyava stha", true), "इषे त्वोर्जे त्वा । वायव स्थ");
  assert.equal(devaToIast("इषे त्वोर्जे त्वा । वायव स्थ"), "iṣe tvorje tvā | vāyava stha");
  // A marked stretch beside an unmarked one: only the marked one is read for accents.
  assert.equal(devaToIast("इषे त्वा । अ॒ग्निमी॑ळे"), "iṣe tvā | agnímīḷe");
});

test("the Taittirīya's double svarita reads as a svarita, and shows as one in Bengali script", () => {
  assert.equal(devaToIast("पु॒रस्ता᳚द्दे॒वेभ्यः॑"), "purástāddevébhyaḥ");
  assert.equal(showSanskrit("पु॒रस्ता᳚द्", "beng", "va"), "পু॒রস্তা॑দ্");
});

test("a word-divided source keeps words apart, joining a final consonant only to a vowel", () => {
  assert.equal(iastToDeva("aham yaśasvinām yaśo viśvā rūpāṇy ādade", false, false), "अहम् यशस्विनाम् यशो विश्वा रूपाण्याददे");
});

test("Bengali script sets the Sāmaveda's numerals as superscripts, since Bengali fonts lack the marks", () => {
  assert.equal(showSanskrit("अ꣢ग्न꣣ आ꣡ या꣢꣯हि", "beng", "va"), "অ<sup>২</sup>গ্ন<sup>৩</sup> আ<sup>১</sup> যা<sup>২র</sup>হি");
  // Devanagari keeps them as marks.
  assert.equal(showSanskrit("अ꣢ग्न", "deva", "va"), "अ꣢ग्न");
});
