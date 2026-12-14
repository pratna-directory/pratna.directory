import Link from "next/link";
import type { ReactNode } from "react";
import T from "@/components/i18n/T";
import { SOURCE_KIND_LABELS } from "@/lib/krama/labels";
import type { Bilingual, Source } from "@/lib/krama/types";

const both = (text: Bilingual) => <T bn={<span className="font-bengali">{text.bn}</span>} en={text.en} />;

/** A source: what it is, who issued it, where it's held, and whether anyone has checked it there. */
export default function SourceCard({ source, linkTitle = true }: { source: Source; linkTitle?: boolean }) {
  const rows: Array<[Bilingual, ReactNode]> = [
    [{ bn: "ধরন", en: "Type" }, both(SOURCE_KIND_LABELS[source.kind])],
    ...(source.authority ? [[{ bn: "কর্তৃপক্ষ", en: "Authority" }, both(source.authority)] as [Bilingual, ReactNode]] : []),
    ...(source.repository ? [[{ bn: "সংরক্ষণস্থল", en: "Repository" }, both(source.repository)] as [Bilingual, ReactNode]] : []),
    ...(source.catalogNumber ? [[{ bn: "ক্যাটালগ নম্বর", en: "Catalogue no." }, <span key="no" className="font-mono text-xs">{source.catalogNumber}</span>] as [Bilingual, ReactNode]] : []),
    ...(source.url
      ? [
          [
            { bn: "ডিজিটাল কপি", en: "Digitised copy" },
            <a key="url" href={source.url} rel="noopener external" className="break-all text-accent hover:underline">
              {new URL(source.url).host}
            </a>,
          ] as [Bilingual, ReactNode],
        ]
      : []),
  ];
  return (
    <div className="border border-stone-200 p-4 dark:border-stone-800 sm:p-5">
      <p className="text-lg leading-snug">
        {linkTitle ? (
          <Link href={`/krama/source/${source.id}`} className="hover:text-accent">
            {both(source.title)}
          </Link>
        ) : (
          both(source.title)
        )}
      </p>
      <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-[9rem_1fr] sm:gap-y-2">
        {rows.map(([label, value]) => (
          <div key={label.en} className="contents">
            <dt className="text-muted">{both(label)}</dt>
            <dd className="mb-2 sm:mb-0">{value}</dd>
          </div>
        ))}
      </dl>
      <p className={`mt-3 inline-flex items-center gap-1.5 border px-2 py-0.5 text-xs ${source.verified ? "border-accent text-accent" : "border-stone-300 text-muted dark:border-stone-700"}`}>
        <span aria-hidden="true">{source.verified ? "✓" : "◌"}</span>
        <T
          bn={source.verified ? "সংরক্ষণস্থলে মিলিয়ে দেখা হয়েছে" : "সংরক্ষণস্থলে এখনও মিলিয়ে দেখা হয়নি"}
          en={source.verified ? "Checked against the holding repository" : "Not yet checked against the holding repository"}
        />
      </p>
      {source.verificationNote && (
        <p lang="en" className="mt-2 text-xs leading-relaxed text-muted">
          {source.verificationNote}
        </p>
      )}
    </div>
  );
}
