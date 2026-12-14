import type { Metadata } from "next";
import { Bilingual, Section } from "@/components/entry/Section";
import T from "@/components/i18n/T";
import PageShell from "@/components/layout/PageShell";
import PronunciationTabs from "@/components/pronunciation/PronunciationTabs";
import { CONSONANTS, SIGNS, VOWELS, type LetterRow } from "@/lib/reference/bengali-key";

export const metadata: Metadata = { title: "প্রতিবর্ণীকরণ ও উচ্চারণ — প্রত্নকোষ" };

const TH = "py-1.5 pr-4 text-left font-normal text-muted";
const TD = "py-1.5 pr-4 align-baseline";

function LetterTable({ rows }: { rows: LetterRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th scope="col" className={TH}>
              <T bn="বর্ণ" en="Letter" />
            </th>
            <th scope="col" className={TH}>
              ISO 15919
            </th>
            <th scope="col" className={TH}>
              IPA
            </th>
            <th scope="col" className={TH}>
              <T bn="উদাহরণ" en="Example" />
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
          {rows.map((row) => (
            <tr key={row.letter}>
              <th scope="row" className={`${TD} text-left font-bengali text-lg font-normal`}>
                {row.letter}
              </th>
              <td className={`${TD} italic`}>{row.iso}</td>
              <td className={`${TD} whitespace-nowrap font-ipa`}>{row.ipa}</td>
              <td className={`${TD} whitespace-nowrap`}>
                <span className="font-bengali">{row.word}</span>{" "}
                <span className="font-ipa text-xs text-muted">{row.wordIpa}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const NOTES: Array<{ bn: string; en: string }> = [
  {
    bn: "অ-কার নেই এমন ব্যঞ্জনের পরেও সাধারণত স্বর /ɔ/ বা /o/ উচ্চারিত হয়, তবে শব্দের শেষে অনেক সময় হয় না: কলম /ko.lom/।",
    en: "A consonant with no vowel sign usually carries the vowel /ɔ/ or /o/, though often not at the end of a word: কলম /ko.lom/.",
  },
  {
    bn: "এ দুইভাবে উচ্চারিত হয়: দেশ /d̪eʃ/, কিন্তু এক /æk/।",
    en: "এ has two sounds: দেশ /d̪eʃ/, but এক /æk/.",
  },
  {
    bn: "শ, ষ, স সাধারণত /ʃ/, তবে যুক্তবর্ণে স অনেক সময় /s/: স্নান /snan/।",
    en: "শ, ষ and স are usually /ʃ/, though স is often /s/ in a conjunct: স্নান /snan/.",
  },
  {
    bn: "ত ও দ দাঁতের দিকে উচ্চারিত হয়, আর ট ও ড মূর্ধার দিকে।",
    en: "Bengali ত and দ are made against the teeth, and ট and ড further back, curled against the palate.",
  },
  {
    bn: "ঝোঁক সাধারণত শব্দের প্রথম দলে পড়ে, এবং এতে অর্থ বদলায় না।",
    en: "Stress usually falls on the first syllable, and doesn't change a word's meaning.",
  },
];

export default function PronunciationPage() {
  return (
    <PageShell bn="প্রতিবর্ণীকরণ ও উচ্চারণ" en="Transliteration and pronunciation">
      <Bilingual
        bn="প্রতিবর্ণীকরণ লেখা বানান দেখায়, আর আইপিএ দেখায় উচ্চারণ। তাই ‘সারা’ শব্দের প্রতিবর্ণীকরণ sārā হলেও উচ্চারণ /ʃa.ɾa/। বাংলার জন্য এই সারণি ISO 15919 মান অনুসরণ করে; অন্য লিপির প্রতিবর্ণীকরণের মান প্রতিটি ভুক্তির ‘লিপ্যন্তর’ অংশে দেওয়া আছে।"
        en="Transliteration shows how a word is spelled, and IPA shows how it sounds, so সারা is transliterated sārā but pronounced /ʃa.ɾa/. This table follows ISO 15919 for Bengali. The standards used for other scripts are given in each entry's Transliteration section."
      />

      <PronunciationTabs current="/pronunciation" />

      <Section id="vowels" bn="স্বরবর্ণ" en="Vowels">
        <LetterTable rows={VOWELS} />
      </Section>

      <Section id="consonants" bn="ব্যঞ্জনবর্ণ" en="Consonants">
        <LetterTable rows={CONSONANTS} />
      </Section>

      <Section id="signs" bn="অন্যান্য চিহ্ন" en="Other signs">
        <LetterTable rows={SIGNS} />
      </Section>

      <Section id="notes" bn="উচ্চারণের নিয়ম" en="Notes on pronunciation">
        <ul className="list-disc space-y-1.5 pl-5">
          {NOTES.map((note) => (
            <li key={note.en}>
              <Bilingual bn={note.bn} en={note.en} />
            </li>
          ))}
        </ul>
      </Section>
    </PageShell>
  );
}
