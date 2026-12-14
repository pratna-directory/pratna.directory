import { Fragment, type ReactNode } from "react";
import T from "@/components/i18n/T";
import { richText } from "@/components/typography/RichText";

interface SectionProps {
  id?: string;
  bn: string;
  en: string;
  children: ReactNode;
  className?: string;
}

export function Section({ id, bn, en, children, className = "" }: SectionProps) {
  return (
    <section id={id} className={`mt-10 scroll-mt-24 min-[1150px]:scroll-mt-16 ${className}`}>
      <h2 className="mb-4 border-b border-stone-200 pb-1 font-bengali text-xl font-normal dark:border-stone-800">
        <T bn={bn} en={en} />
      </h2>
      {children}
    </section>
  );
}

export function Fold({ id, bn, en, children }: SectionProps) {
  return (
    <details id={id} className="group scroll-mt-24 min-[1150px]:scroll-mt-16 border-b border-stone-200 dark:border-stone-800">
      <summary className="cursor-pointer py-2.5 font-bengali text-base font-normal text-stone-700 hover:text-accent dark:text-stone-300">
        <T bn={bn} en={en} />
      </summary>
      <div className="pb-5 pt-1">{children}</div>
    </details>
  );
}

/**
 * The language class for something with content in only one language: its heading or label is then
 * hidden in the other language too, instead of sitting above nothing. Empty when both have content.
 */
export function onlyLanguage(hasBn: unknown, hasEn: unknown): string {
  if (hasBn && !hasEn) return "lang-bn";
  if (hasEn && !hasBn) return "lang-en";
  return "";
}

/** Joins whichever items exist with middle dots, so a blank field never leaves a stray separator. */
export function Dotted({ items }: { items: ReactNode[] }) {
  return (
    <>
      {items.filter(Boolean).map((item, index) => (
        <Fragment key={index}>
          {index > 0 && <span aria-hidden="true"> · </span>}
          {item}
        </Fragment>
      ))}
    </>
  );
}

/** One paragraph of body text, in whichever language is active. */
export function Bilingual({
  bn,
  en,
  className = "text-sm",
}: {
  bn: string;
  en: string;
  className?: string;
}) {
  return (
    <>
      {bn && (
        <p lang="bn" className={`lang-bn font-bengali leading-relaxed ${className}`}>
          {richText(bn)}
        </p>
      )}
      {en && <p className={`lang-en leading-relaxed ${className}`}>{richText(en)}</p>}
    </>
  );
}
