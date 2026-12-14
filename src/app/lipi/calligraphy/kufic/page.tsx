import type { Metadata } from "next";
import { Bilingual } from "@/components/entry/Section";
import PageShell from "@/components/layout/PageShell";
import CalligraphyTabs from "@/components/unicode/CalligraphyTabs";
import KuficEditor from "@/components/unicode/KuficEditor";
import { canonical } from "@/lib/seo";

export const metadata: Metadata = {
  title: "চৌকো কুফি — প্রত্নলিপি",
  description: "Square (banna'i) Kufic on a grid: paint strokes cell by cell, style them, check the rules, and export SVG or PNG. গ্রিডের ঘরে ঘরে চৌকো কুফি।",
  ...canonical("/lipi/calligraphy/kufic"),
};

export default function KuficPage() {
  return (
    <PageShell bn="আরবি ক্যালিগ্রাফি" en="Arabic calligraphy" wide>
      <CalligraphyTabs section="kufic" />
      <Bilingual
        bn="চৌকো কুফিতে হরফ আঁকা হয় গ্রিডের ঘরে ঘরে, এক ঘর মোটা দাগে। ঘর ভরে আঁকুন, আয়না দিয়ে দুই দিক একসাথে আঁকুন, রূপ বদলান, আর নিয়ম মানা হলো কি না দেখে নিন। শেষে SVG বা PNG হিসেবে ডাউনলোড করুন।"
        en="Square Kufic builds letters from strokes one cell thick, square by square. Fill cells, mirror them, change the style, and check the rules. The work comes out as SVG or PNG."
        className="max-w-prose text-base text-stone-600 dark:text-stone-400"
      />
      <div className="mt-6">
        <KuficEditor />
      </div>
    </PageShell>
  );
}
