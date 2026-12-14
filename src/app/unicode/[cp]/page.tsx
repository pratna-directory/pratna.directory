import type { Metadata } from "next";
import { notFound } from "next/navigation";
import UnicodeExplorer from "@/components/unicode/UnicodeExplorer";
import UnicodeFrame from "@/components/unicode/UnicodeFrame";
import { formatCodePoint, parseCodePoint } from "@/lib/unicode/codepoint";
import { canonical } from "@/lib/seo";

interface Props {
  params: Promise<{ cp: string }>;
}

/** /unicode/U+0995, and the other ways parseCodePoint reads, open the map at that character. */
async function codePointFrom(params: Props["params"]): Promise<number | null> {
  const { cp } = await params;
  return parseCodePoint(decodeURIComponent(cp));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const cp = await codePointFrom(params);
  if (cp === null) return {};
  return {
    title: `${formatCodePoint(cp)} — ইউনিকোড — প্রত্নলিপি`,
    // One page per code point would be a million near-empty pages to a search engine.
    robots: { index: false, follow: true },
    ...canonical("/unicode"),
  };
}

export default async function CodePointPage({ params }: Props) {
  const cp = await codePointFrom(params);
  if (cp === null) notFound();
  return (
    <UnicodeFrame>
      <UnicodeExplorer initialCp={cp} />
    </UnicodeFrame>
  );
}
