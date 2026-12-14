import type { Metadata } from "next";
import Link from "next/link";
import { Bilingual } from "@/components/entry/Section";
import T from "@/components/i18n/T";
import PageShell from "@/components/layout/PageShell";
import { getAllEntries } from "@/lib/data/loader";
import { toBnDigits } from "@/lib/format";

export const metadata: Metadata = { title: "সংস্করণ — প্রত্নকোষ" };

const TH = "py-1.5 pr-4 text-left font-normal text-muted";
const TD = "py-2 pr-4 align-baseline";

function DateCell({ value }: { value?: string }) {
  const date = value?.slice(0, 10);
  return date ? <T bn={toBnDigits(date)} en={date} /> : null;
}

export default function RevisionsPage() {
  const entries = getAllEntries().sort((a, b) =>
    (b.editorial?.updated_at ?? "").localeCompare(a.editorial?.updated_at ?? "")
  );

  return (
    <PageShell bn="সংস্করণ" en="Revision history">
      <Bilingual
        bn="প্রতিটি ভুক্তির বর্তমান সংস্করণ ও শেষ হালনাগাদের তারিখ। প্রতিটি পরিবর্তনের আলাদা বিবরণ এখনো রাখা হয় না।"
        en="The current version of each entry and when it was last updated. A log of individual changes isn't kept yet."
      />
      <div className="mt-5 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th scope="col" className={TH}>
                <T bn="ভুক্তি" en="Entry" />
              </th>
              <th scope="col" className={TH}>
                <T bn="সংস্করণ" en="Version" />
              </th>
              <th scope="col" className={TH}>
                <T bn="শেষ হালনাগাদ" en="Last updated" />
              </th>
              <th scope="col" className={TH}>
                <T bn="প্রথম প্রকাশ" en="First added" />
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
            {entries.map((entry) => (
              <tr key={entry.slug}>
                <th scope="row" className={`${TD} text-left font-normal`}>
                  <Link href={`/entry/${entry.slug}`} className="hover:text-accent hover:underline">
                    <T bn={entry.headword.target_script.text} en={entry.headword.latin_script} />
                  </Link>
                </th>
                <td className={TD}>
                  {entry.editorial?.version && (
                    <T bn={toBnDigits(entry.editorial.version)} en={entry.editorial.version} />
                  )}
                </td>
                <td className={`${TD} whitespace-nowrap`}>
                  <DateCell value={entry.editorial?.updated_at} />
                </td>
                <td className={`${TD} whitespace-nowrap`}>
                  <DateCell value={entry.editorial?.created_at} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PageShell>
  );
}
