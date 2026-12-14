import { notFound } from "next/navigation";
import { getAllEntries, getEntryBySlug } from "@/lib/data/loader";
import { entryCard, siteCard } from "@/lib/og/card";
import { cardData } from "@/lib/og/entryData";
import { pngResponse } from "@/lib/og/render";
import { getShaper } from "@/lib/og/text";

/**
 * An entry's link-preview picture, drawn when the site is built: the name, its Roman spelling and sound, what
 * kind of word it is, where it comes from, and how much is known. Not its meaning: that's for the page.
 */
export const alt = "প্রত্নকোষের ভুক্তি";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamicParams = false;

export function generateStaticParams() {
  return getAllEntries().map((entry) => ({ slug: entry.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const entry = getEntryBySlug(slug);
  if (!entry) notFound();
  // An entry without a name yet gets the site's own picture.
  if (!entry.headword.target_script.text) return pngResponse(siteCard());
  return pngResponse(entryCard(cardData(entry), await getShaper()));
}
