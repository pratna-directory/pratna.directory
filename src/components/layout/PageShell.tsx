import type { ReactNode } from "react";
import T from "@/components/i18n/T";

/** Shared frame for the reference pages: single column with a plain Tiro Bangla title. */
export default function PageShell({
  bn,
  en,
  children,
  wide = false,
}: {
  bn: string;
  en: string;
  children: ReactNode;
  /** Wider, for pages of wide tables (the IPA chart); the title and margins stay the same. */
  wide?: boolean;
}) {
  return (
    <main className={`mx-auto w-full ${wide ? "max-w-6xl" : "max-w-3xl"} flex-1 px-4 py-10 sm:px-6`}>
      <h1 className="font-bengali text-4xl font-normal leading-snug tracking-tight">
        <T bn={bn} en={en} />
      </h1>
      <div className="mt-6">{children}</div>
    </main>
  );
}
