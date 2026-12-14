import type { Metadata } from "next";
import { Suspense } from "react";
import PageShell from "@/components/layout/PageShell";
import T from "@/components/i18n/T";
import Writing from "@/components/brand/Writing";
import ShastraSearch from "@/components/shastra/ShastraSearch";
import { getWorks } from "@/lib/shastra/load";
import { codeOfWork, type Named } from "@/lib/shastra/search-codes";

// Unlisted, as the rest of প্রত্নশাস্ত্র is while it's being tested.
export const metadata: Metadata = { title: "খুঁজুন — প্রত্নশাস্ত্র", robots: { index: false, follow: false } };

/** Each book's parts, as codes: /tanakh.gen, /mbh.6, /tipitaka.dn. */
function sectionCodes(): Named[] {
  return getWorks().flatMap((work) => {
    const code = codeOfWork(work.slug);
    if (!code || work.sections.length < 2) return [];
    return work.sections.map((section) => ({
      code: `${code}.${section.id.toLowerCase()}`,
      bn: `${work.title.bn}: ${section.title.bn}`,
      en: `${work.title.en}: ${section.title.en}`,
    }));
  });
}

/** প্রত্নশাস্ত্র's search: its bar, the books with matches, the matches, and what the codes mean. */
export default function ShastraSearchPage() {
  return (
    <PageShell bn="প্রত্নশাস্ত্রে খুঁজুন" en="Search the scriptures">
      {/* The query is read in the browser, so the page itself is built once. */}
      <Suspense
        fallback={
          <Writing>
            <T bn="লোড হচ্ছে…" en="Loading…" />
          </Writing>
        }
      >
        <ShastraSearch sections={sectionCodes()} />
      </Suspense>
    </PageShell>
  );
}
