import { ArrowRight } from "lucide-react";
import T from "@/components/i18n/T";
import TransitionLink from "@/components/layout/TransitionLink";

/**
 * The way from a pillar's tab on the homepage to everything in it (the library, the index, the tools): a button of
 * its own under the bar and its filters, not one more word in their row, where it read as a filter.
 */
export default function SeeAll({ href, bn, en }: { href: string; bn: string; en: string }) {
  return (
    <TransitionLink
      href={href}
      className="mt-5 inline-flex h-9 items-center gap-2 border border-accent px-4 text-sm text-accent transition-colors hover:bg-accent hover:text-ground"
    >
      <T bn={<span className="font-bengali">{bn}</span>} en={en} />
      <ArrowRight aria-hidden="true" className="h-4 w-4" />
    </TransitionLink>
  );
}
