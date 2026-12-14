import type { Metadata } from "next";
import Link from "next/link";
import AncientGlyph from "@/components/brand/AncientGlyph";
import NotFoundArt from "@/components/brand/NotFoundArt";
import PageShell from "@/components/layout/PageShell";
import T from "@/components/i18n/T";

export const metadata: Metadata = { title: "পাতাটি পাওয়া যায়নি — প্রত্ন" };

export default function NotFound() {
  return (
    <PageShell bn="পাতাটি পাওয়া যায়নি" en="Page not found">
      <AncientGlyph state="tilted" size={96} className="mb-8 ml-1" />
      {/* হট্টিমা টিম্ টিম্, duck or Lilith at random (public/brand/* via NotFoundArt). */}
      <NotFoundArt />
      <Link href="/" className="inline-flex h-8 items-center text-accent underline decoration-1 underline-offset-4">
        <T bn="অনুসন্ধানে ফিরুন" en="Back to search" />
      </Link>
    </PageShell>
  );
}
