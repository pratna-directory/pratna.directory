import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/entry/Section";
import T from "@/components/i18n/T";
import PageShell from "@/components/layout/PageShell";
import { ABBREVIATIONS, PHONETIC_MARKS, SYMBOLS, type Notation } from "@/lib/reference/abbreviations";
import { LANGUAGES } from "@/lib/reference/languages";

export const metadata: Metadata = { title: "সংকেত ও প্রতীক — প্রত্নকোষ" };

function NotationList({ items }: { items: Notation[] }) {
  return (
    <dl className="divide-y divide-stone-200 text-sm dark:divide-stone-800">
      {items.map((item) => (
        <div key={item.mark} className="grid grid-cols-[4.5rem_1fr] gap-x-3 py-1.5 sm:grid-cols-[6rem_1fr_9rem]">
          <dt className={item.ipa ? "font-ipa" : ""}>{item.mark}</dt>
          <dd>
            <T bn={item.bn} en={item.en} />
          </dd>
          {item.example && (
            <dd className={`col-start-2 text-muted sm:col-start-3 sm:text-right ${item.ipa ? "font-ipa" : ""}`}>
              {item.example}
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}

export default function AbbreviationsPage() {
  return (
    <PageShell bn="সংকেত ও প্রতীক" en="Abbreviations and symbols">
      <Section id="symbols" bn="প্রতীক" en="Symbols">
        <NotationList items={SYMBOLS} />
      </Section>

      <Section id="phonetic" bn="উচ্চারণের চিহ্ন" en="Pronunciation marks">
        <NotationList items={PHONETIC_MARKS} />
        <p className="mt-2 text-sm">
          <Link href="/pronunciation" className="underline decoration-1 underline-offset-2 hover:text-accent">
            <T bn="বাংলা বর্ণের উচ্চারণ" en="How Bengali letters are pronounced" />
          </Link>
        </p>
      </Section>

      <Section id="abbreviations" bn="সংক্ষেপ" en="Abbreviations">
        <NotationList items={ABBREVIATIONS} />
      </Section>

      <Section id="codes" bn="ভাষার সংকেত" en="Language codes">
        <dl className="grid gap-x-8 text-sm sm:grid-cols-2">
          {Object.entries(LANGUAGES).map(([code, language]) => (
            <div key={code} className="flex justify-between gap-3 border-b border-stone-200 py-1.5 dark:border-stone-800">
              <dd className="order-1">
                <T bn={language.bn} en={language.en} />
              </dd>
              <dt className="order-2 font-mono text-xs text-muted">{code}</dt>
            </div>
          ))}
        </dl>
      </Section>
    </PageShell>
  );
}
