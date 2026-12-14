import type { Metadata } from "next";
import { Suspense } from "react";
import { Bilingual } from "@/components/entry/Section";
import PageShell from "@/components/layout/PageShell";
import NameSearch from "@/components/search/NameSearch";
import LipiTools from "@/components/unicode/LipiTools";
import { canonical } from "@/lib/seo";
import { PILLARS } from "@/lib/site";

const { about } = PILLARS.lipi;

export const metadata: Metadata = { title: "প্রত্নলিপি", description: `${about.bn} ${about.en}`, ...canonical("/lipi") };

/** প্রত্নলিপি's own page: the homepage's name and search at the top, as on the other pillars' pages, and its tools under them. */
export default function LipiPage() {
  return (
    <>
      <Suspense>
        <NameSearch rows={[]} docked="lipi" />
      </Suspense>
      <div className="flex flex-1 flex-col [view-transition-name:face-panel]">
        <PageShell bn="সরঞ্জাম" en="Tools">
          <Bilingual bn={about.bn} en={about.en} className="text-base text-stone-600 dark:text-stone-400" />
          <div className="mt-6">
            <LipiTools />
          </div>
        </PageShell>
      </div>
    </>
  );
}
