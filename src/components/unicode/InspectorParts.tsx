import type { ReactNode } from "react";
import T from "@/components/i18n/T";
import type { Label } from "@/lib/unicode/labels";

/** A property and its value, in the inspector's two-column list. The label comes from data/unicode-labels.json. */
export function Row({ of, children }: { of: Label; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted" title={of.about?.en}>
        <T bn={of.bn} en={of.en} />
      </dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  );
}

/** A titled section of the inspector. */
export function Card({ of, children }: { of: Label; children: ReactNode }) {
  return (
    <section className="mt-4 border-t border-stone-200 pt-3 dark:border-stone-800">
      <h3 className="mb-2 text-xs uppercase tracking-wide text-muted">
        <T bn={of.bn} en={of.en} />
      </h3>
      {children}
    </section>
  );
}
