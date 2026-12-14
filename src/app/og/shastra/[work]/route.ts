import { bnDigits, workCard } from "@/lib/og/card";
import { pngResponse } from "@/lib/og/render";
import { getShaper } from "@/lib/og/text";
import { getWork, getWorks } from "@/lib/shastra/load";
import { SITE_URL } from "@/lib/site";

/**
 * A work's link-preview picture, drawn when the site is built: its name in Bengali and English, who made it and
 * when, the shelves it stands on, and how much of it there is. The work's page and its chapters name it in their
 * metadata (shastraOpenGraph). It's a route of its own, not an opengraph-image file beside the work's page, since
 * the chapters' catch-all route there would take its address for a chapter's.
 */
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getWorks().map((work) => ({ work: work.slug }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ work: string }> }) {
  const work = getWork((await params).work);
  if (!work) return new Response("Not found", { status: 404 });
  const segments = work.sections.reduce((sum, section) => sum + section.chapters.reduce((count, chapter) => count + chapter.segments, 0), 0);
  return pngResponse(
    workCard(
      {
        title: work.title.bn,
        english: work.title.en,
        author: work.author?.bn,
        date: work.date?.bn,
        shelf: (work.shelf ?? []).map((shelf) => shelf.title.bn),
        // How much of it there is: its verses or paragraphs, and the texts, translations and commentaries it's read in.
        stats: [`${bnDigits(segments.toLocaleString("en-IN"))}টি ${work.segmentName.bn}`, `${bnDigits(work.versions.length)}টি সংস্করণ`],
        host: SITE_URL ? new URL(SITE_URL).host : undefined,
      },
      await getShaper()
    )
  );
}
