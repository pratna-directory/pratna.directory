import Link from "next/link";
import T from "@/components/i18n/T";
import { ConstructionNotice } from "@/components/krama/UnderConstruction";
import { KRAMA_OPEN } from "@/lib/site";

/**
 * The homepage's ক্রম tab. While প্রত্নক্রম is closed, its bar's place holds the notice /krama shows; open, it leads to its list, which has its own filter. /krama itself leaves it out.
 */
export default function KramaTab() {
  if (KRAMA_OPEN)
    return (
      <Link href="/krama" className="inline-flex h-12 w-full max-w-xl items-center border border-stone-300 px-4 text-muted hover:text-accent dark:border-stone-700">
        <T bn="প্রত্নক্রমের ঘটনা দেখুন" en="See Pratnakrama's events" />
      </Link>
    );
  return (
    <div className="flex w-full max-w-xl flex-col items-center px-2 pt-10 text-center">
      <ConstructionNotice />
    </div>
  );
}
