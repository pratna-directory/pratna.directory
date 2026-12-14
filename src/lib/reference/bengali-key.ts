/** Standard Bengali letters with their ISO 15919 transliteration, usual sound and a common word. */
export interface LetterRow {
  letter: string;
  iso: string;
  ipa: string;
  word: string;
  wordIpa: string;
}

export const VOWELS: LetterRow[] = [
  { letter: "অ", iso: "a", ipa: "/ɔ/, /o/", word: "অমর", wordIpa: "/ɔ.moɾ/" },
  { letter: "আ", iso: "ā", ipa: "/a/", word: "আম", wordIpa: "/am/" },
  { letter: "ই", iso: "i", ipa: "/i/", word: "ইট", wordIpa: "/iʈ/" },
  { letter: "ঈ", iso: "ī", ipa: "/i/", word: "ঈদ", wordIpa: "/id̪/" },
  { letter: "উ", iso: "u", ipa: "/u/", word: "উট", wordIpa: "/uʈ/" },
  { letter: "ঊ", iso: "ū", ipa: "/u/", word: "ঊষা", wordIpa: "/u.ʃa/" },
  { letter: "ঋ", iso: "r̥", ipa: "/ɾi/", word: "ঋতু", wordIpa: "/ɾi.t̪u/" },
  { letter: "এ", iso: "ē", ipa: "/e/, /æ/", word: "এক", wordIpa: "/æk/" },
  { letter: "ঐ", iso: "ai", ipa: "/oi̯/", word: "ঐক্য", wordIpa: "/oi̯k.ko/" },
  { letter: "ও", iso: "ō", ipa: "/o/", word: "ওজন", wordIpa: "/o.d͡ʒon/" },
  { letter: "ঔ", iso: "au", ipa: "/ou̯/", word: "ঔষধ", wordIpa: "/ou̯.ʃod̪ʱ/" },
];

export const CONSONANTS: LetterRow[] = [
  { letter: "ক", iso: "k", ipa: "/k/", word: "কলা", wordIpa: "/kɔ.la/" },
  { letter: "খ", iso: "kh", ipa: "/kʰ/", word: "খই", wordIpa: "/kʰoi̯/" },
  { letter: "গ", iso: "g", ipa: "/ɡ/", word: "গান", wordIpa: "/ɡan/" },
  { letter: "ঘ", iso: "gh", ipa: "/ɡʱ/", word: "ঘর", wordIpa: "/ɡʱɔɾ/" },
  { letter: "ঙ", iso: "ṅ", ipa: "/ŋ/", word: "ব্যাঙ", wordIpa: "/bæŋ/" },
  { letter: "চ", iso: "c", ipa: "/t͡ʃ/", word: "চা", wordIpa: "/t͡ʃa/" },
  { letter: "ছ", iso: "ch", ipa: "/t͡ʃʰ/", word: "ছবি", wordIpa: "/t͡ʃʰo.bi/" },
  { letter: "জ", iso: "j", ipa: "/d͡ʒ/", word: "জল", wordIpa: "/d͡ʒɔl/" },
  { letter: "ঝ", iso: "jh", ipa: "/d͡ʒʱ/", word: "ঝড়", wordIpa: "/d͡ʒʱɔɽ/" },
  { letter: "ঞ", iso: "ñ", ipa: "/n/", word: "অঞ্চল", wordIpa: "/ɔn.t͡ʃol/" },
  { letter: "ট", iso: "ṭ", ipa: "/ʈ/", word: "টাকা", wordIpa: "/ʈa.ka/" },
  { letter: "ঠ", iso: "ṭh", ipa: "/ʈʰ/", word: "ঠিক", wordIpa: "/ʈʰik/" },
  { letter: "ড", iso: "ḍ", ipa: "/ɖ/", word: "ডাল", wordIpa: "/ɖal/" },
  { letter: "ঢ", iso: "ḍh", ipa: "/ɖʱ/", word: "ঢাকা", wordIpa: "/ɖʱa.ka/" },
  { letter: "ণ", iso: "ṇ", ipa: "/n/", word: "হরিণ", wordIpa: "/ɦo.ɾin/" },
  { letter: "ত", iso: "t", ipa: "/t̪/", word: "তাল", wordIpa: "/t̪al/" },
  { letter: "থ", iso: "th", ipa: "/t̪ʰ/", word: "থালা", wordIpa: "/t̪ʰa.la/" },
  { letter: "দ", iso: "d", ipa: "/d̪/", word: "দিন", wordIpa: "/d̪in/" },
  { letter: "ধ", iso: "dh", ipa: "/d̪ʱ/", word: "ধান", wordIpa: "/d̪ʱan/" },
  { letter: "ন", iso: "n", ipa: "/n/", word: "নাম", wordIpa: "/nam/" },
  { letter: "প", iso: "p", ipa: "/p/", word: "পান", wordIpa: "/pan/" },
  { letter: "ফ", iso: "ph", ipa: "/pʰ/, /f/", word: "ফল", wordIpa: "/pʰɔl/" },
  { letter: "ব", iso: "b", ipa: "/b/", word: "বই", wordIpa: "/boi̯/" },
  { letter: "ভ", iso: "bh", ipa: "/bʱ/", word: "ভাত", wordIpa: "/bʱat̪/" },
  { letter: "ম", iso: "m", ipa: "/m/", word: "মা", wordIpa: "/ma/" },
  { letter: "য", iso: "y", ipa: "/d͡ʒ/", word: "যম", wordIpa: "/d͡ʒɔm/" },
  { letter: "র", iso: "r", ipa: "/ɾ/", word: "রাত", wordIpa: "/ɾat̪/" },
  { letter: "ল", iso: "l", ipa: "/l/", word: "লাল", wordIpa: "/lal/" },
  { letter: "শ", iso: "ś", ipa: "/ʃ/", word: "শাক", wordIpa: "/ʃak/" },
  { letter: "ষ", iso: "ṣ", ipa: "/ʃ/", word: "ষাট", wordIpa: "/ʃaʈ/" },
  { letter: "স", iso: "s", ipa: "/ʃ/, /s/", word: "সাত", wordIpa: "/ʃat̪/" },
  { letter: "হ", iso: "h", ipa: "/ɦ/", word: "হাত", wordIpa: "/ɦat̪/" },
  { letter: "ড়", iso: "ṛ", ipa: "/ɽ/", word: "বড়", wordIpa: "/bɔ.ɽo/" },
  { letter: "ঢ়", iso: "ṛh", ipa: "/ɽ/", word: "গাঢ়", wordIpa: "/ɡa.ɽo/" },
  { letter: "য়", iso: "ẏ", ipa: "/e̯/, /j/", word: "ভয়", wordIpa: "/bʱɔe̯/" },
];

export const SIGNS: LetterRow[] = [
  { letter: "ৎ", iso: "t", ipa: "/t̪/", word: "হঠাৎ", wordIpa: "/ɦɔ.ʈʰat̪/" },
  { letter: "ং", iso: "ṁ", ipa: "/ŋ/", word: "রং", wordIpa: "/ɾɔŋ/" },
  { letter: "ঃ", iso: "ḥ", ipa: "", word: "দুঃখ", wordIpa: "/d̪uk.kʰo/" },
  { letter: "ঁ", iso: "m̐", ipa: "/ã/", word: "চাঁদ", wordIpa: "/t͡ʃãd̪/" },
];
