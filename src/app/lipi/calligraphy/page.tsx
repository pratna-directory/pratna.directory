import type { Metadata } from "next";
import CalligraphyTabs from "@/components/unicode/CalligraphyTabs";
import CalligraphyTool from "@/components/unicode/CalligraphyTool";
import PageShell from "@/components/layout/PageShell";
import { Bilingual } from "@/components/entry/Section";
import { canonical } from "@/lib/seo";

export const metadata: Metadata = {
  title: "আরবি ক্যালিগ্রাফি — প্রত্নলিপি",
  description: "Arabic text set in calligraphic fonts, with the font's own letter forms, drawn as SVG outlines. আরবি লেখা ক্যালিগ্রাফির ফন্টে।",
  ...canonical("/lipi/calligraphy"),
};

export default function CalligraphyPage() {
  return (
    <PageShell bn="আরবি ক্যালিগ্রাফি" en="Arabic calligraphy" wide>
      <CalligraphyTabs section="type" />
      <Bilingual
        bn="আরবিতে কিছু লিখুন, তারপর একটা ফন্ট বেছে নিন। ফন্টের নিজের ফিচারগুলো, যেমন লিগেচার বা শব্দের শুরু-মাঝ-শেষে হরফের রূপ, চালু বা বন্ধ করা যায়। লেখাটা SVG বা PNG হিসেবে ডাউনলোড করুন।"
        en="Type Arabic, pick a font, and switch the font's own letter forms on and off (ligatures, initial, medial and final shapes). The result comes as SVG or PNG."
        className="max-w-prose text-base text-stone-600 dark:text-stone-400"
      />
      <div className="mt-6">
        <CalligraphyTool />
      </div>
    </PageShell>
  );
}
