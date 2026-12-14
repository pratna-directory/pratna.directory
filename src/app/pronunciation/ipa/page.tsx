import type { Metadata } from "next";
import { canonical } from "@/lib/seo";
import PageShell from "@/components/layout/PageShell";
import { Bilingual } from "@/components/entry/Section";
import ViewToggle from "@/components/view/ViewToggle";
import IPAChart from "@/components/ipa/IPAChart";
import PronunciationTabs from "@/components/pronunciation/PronunciationTabs";

export const metadata: Metadata = {
  title: "আন্তর্জাতিক ধ্বনিলিপি — প্রত্নকোষ",
  description:
    "আন্তর্জাতিক ধ্বনিলিপির ছক: স্বরধ্বনি, ফুসফুসীয় ও অফুসফুসীয় ব্যঞ্জনধ্বনি, বিশেষক ও অধিখণ্ডীয় চিহ্ন, নমুনা অডিওসহ। The IPA chart: vowels, pulmonic and non-pulmonic consonants, diacritics and suprasegmentals, with recordings.",
  ...canonical("/pronunciation/ipa"),
};

/**
 * The IPA chart, a tab of the pronunciation pages beside the Bengali key: the same title and tabs, in a wider
 * frame for its tables. Simple shows the IPA's own chart; Detailed, every symbol on Wikipedia's charts with audio.
 */
export default function IPAPage() {
  return (
    <PageShell bn="প্রতিবর্ণীকরণ ও উচ্চারণ" en="Transliteration and pronunciation" wide>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="max-w-3xl">
          <div className="view-simple">
            <Bilingual
              bn="আন্তর্জাতিক ধ্বনিতাত্ত্বিক সমিতির নিজস্ব ছক (২০১৫): স্বরধ্বনি, ফুসফুসীয় ও অফুসফুসীয় ব্যঞ্জনধ্বনি, অন্যান্য চিহ্ন, বিশেষক আর অধিখণ্ডীয় চিহ্ন। চিহ্নে চাপলে উচ্চারণ শোনা যাবে।"
              en="The International Phonetic Association's own chart (2015): vowels, pulmonic and non-pulmonic consonants, other symbols, diacritics and suprasegmentals. Press a symbol to hear it."
            />
          </div>
          <div className="view-detailed">
            <Bilingual
              bn="উইকিপিডিয়ার অডিওসহ ছকের সব চিহ্ন: মধ্য সারিসহ স্বরধ্বনি, ঘৃষ্ট ও পার্শ্বিক ধ্বনিসহ ব্যঞ্জন, যুগ্ম-উচ্চারিত ব্যঞ্জন আর পূর্ণ শীৎকার-সারণি। যেসব ধ্বনির রেকর্ডিং নেই, সেগুলোর চিহ্ন ফিকে।"
              en="Every symbol on Wikipedia's charts with audio: the vowels with their mid row, consonants with affricates and laterals, co-articulated consonants, and the full table of clicks. Symbols without a recording are shown faint."
            />
          </div>
        </div>
        <ViewToggle />
      </div>

      <PronunciationTabs current="/pronunciation/ipa" />

      <div className="mt-8">
        <IPAChart />
      </div>
    </PageShell>
  );
}
