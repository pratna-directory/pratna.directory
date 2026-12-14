import type { Metadata } from "next";
import { Bilingual } from "@/components/entry/Section";
import PageShell from "@/components/layout/PageShell";
import CalligraphyCompose from "@/components/unicode/CalligraphyCompose";
import CalligraphyTabs from "@/components/unicode/CalligraphyTabs";
import { canonical } from "@/lib/seo";

export const metadata: Metadata = {
  title: "হরফ বেছে সাজানো — প্রত্নলিপি",
  description: "Compose a calligraphic panel from Thuluth's letter forms, one glyph at a time. সুলুসের হরফ বেছে বেছে সাজানো নকশা।",
  ...canonical("/lipi/calligraphy/compose"),
};

export default function ComposePage() {
  return (
    <PageShell bn="আরবি ক্যালিগ্রাফি" en="Arabic calligraphy" wide>
      <CalligraphyTabs section="compose" />
      <Bilingual
        bn="একটা হরফ বেছে নিন, তারপর তার কোনো রূপে ক্লিক করুন, সেটা ক্যানভাসে বসবে। টেনে সরান, বড়ো-ছোটো করুন, ঘোরান। সুলুসের ১,১৫৬টা রূপ আছে, প্রতিটা হরফের অনেকগুলো।"
        en="Pick a letter, then click one of its forms to set it on the canvas. Drag it into place, size it and turn it. Thuluth has 1,156 forms, many to each letter."
        className="max-w-prose text-base text-stone-600 dark:text-stone-400"
      />
      <div className="mt-6">
        <CalligraphyCompose />
      </div>
    </PageShell>
  );
}
