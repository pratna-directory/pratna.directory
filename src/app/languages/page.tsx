import type { Metadata } from "next";
import Link from "next/link";
import { Bilingual } from "@/components/entry/Section";
import T from "@/components/i18n/T";
import PageShell from "@/components/layout/PageShell";
import { languageIndex } from "@/lib/data/catalog";
import { getAllEntries } from "@/lib/data/loader";
import { toBnDigits } from "@/lib/format";
import { bnTerm } from "@/lib/i18n/terms";
import { LANGUAGES } from "@/lib/reference/languages";

export const metadata: Metadata = { title: "ভাষা — প্রত্নকোষ" };

export default function LanguagesPage() {
  const languages = languageIndex(getAllEntries());

  return (
    <PageShell bn="ভাষা" en="Languages">
      <Bilingual
        bn="কোনো নামের ব্যুৎপত্তির কোনো ধাপে এই অভিধানে যেসব ভাষা এসেছে। পুনর্গঠিত ভাষার কোনো লিখিত প্রমাণ নেই; তুলনামূলক পদ্ধতিতে তার রূপ অনুমান করা হয়।"
        en="Every language that appears at a stage of a name's etymology in this dictionary. A reconstructed language has no written record, and its forms are inferred by comparing its descendants."
      />
      <div className="mt-5 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted">
              <th scope="col" className="py-1.5 pr-4 font-normal">
                <T bn="ভাষা" en="Language" />
              </th>
              <th scope="col" className="py-1.5 pr-4 font-normal">
                <T bn="ভাষাগোষ্ঠী" en="Family" />
              </th>
              <th scope="col" className="py-1.5 font-normal">
                <T bn="নাম" en="Names" />
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
            {languages.map(({ code, names }) => {
              const language = LANGUAGES[code];
              return (
                <tr key={code} className="align-baseline">
                  <th scope="row" className="py-2 pr-4 text-left font-normal">
                    <T bn={language?.bn ?? code} en={language?.en ?? code} />
                    {language?.reconstructed && (
                      <span className="block text-xs text-muted">
                        <T bn="পুনর্গঠিত" en="reconstructed" />
                      </span>
                    )}
                  </th>
                  <td className="py-2 pr-4 text-xs text-muted">
                    {language && (
                      <T bn={language.family.map(bnTerm).join(" › ")} en={language.family.join(" › ")} />
                    )}
                  </td>
                  <td className="py-2">
                    <span className="flex flex-wrap gap-x-3">
                      {names.map((name) => (
                        <Link key={name.slug} href={`/entry/${name.slug}`} className="hover:text-accent hover:underline">
                          <T bn={name.bn} en={name.latin} />
                        </Link>
                      ))}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">
        <T bn={`মোট ${toBnDigits(languages.length)}টি ভাষা`} en={`${languages.length} languages`} />
      </p>
    </PageShell>
  );
}
