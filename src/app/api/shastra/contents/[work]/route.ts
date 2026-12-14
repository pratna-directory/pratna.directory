import { NextResponse } from "next/server";
import { chapterNavLabel, getWork, getWorks } from "@/lib/shastra/load";

// Built once per work as a static file, so it needs no server function: the jump bar's list of a work's chapters.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getWorks().map((work) => ({ work: work.slug }));
}

export type JumpContents = Array<{ id: string; bn: string; en: string; chapters: Array<[string, string, string, string?, string?]> }>;

/**
 * A work's sections, each with its chapters as [address under the work, Bengali name, English name], and where
 * a chapter sits under divisions of its book, their names (Mūlapaṇṇāsa › Opammavagga) in Bengali and English.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ work: string }> }) {
  const work = getWork((await params).work);
  if (!work) return NextResponse.json([], { status: 404 });
  const contents: JumpContents = work.sections.map((section) => ({
    id: section.id,
    bn: section.title.bn,
    en: section.title.en,
    chapters: section.chapters.map((chapter) => {
      // Numbered where a name repeats in its part (the Caryāpada's poets).
      const label = chapterNavLabel(work, chapter);
      return chapter.levels?.length
        ? [chapter.ref.join("/"), label.bn, label.en, chapter.levels.map((level) => level.bn).join(" › "), chapter.levels.map((level) => level.en).join(" › ")]
        : [chapter.ref.join("/"), label.bn, label.en];
    }),
  }));
  return NextResponse.json(contents);
}
