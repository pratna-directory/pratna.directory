import { NextResponse } from "next/server";
import { contentsList } from "@/lib/shastra/contents";
import { getWork, getWorks } from "@/lib/shastra/load";

// Built once per section as a static file: a long work's contents page fetches a section's list as it's opened
// (the Tipiṭaka's thirty-six books, over seven thousand suttas, drawn at once made the page about two megabytes).
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getWorks().flatMap((work) => work.sections.filter((section) => section.list).map((section) => ({ work: work.slug, section: section.id })));
}

export async function GET(_request: Request, { params }: { params: Promise<{ work: string; section: string }> }) {
  const { work: slug, section: id } = await params;
  const work = getWork(slug);
  const section = work?.sections.find((each) => each.id === id && each.list);
  if (!work || !section) return NextResponse.json([], { status: 404 });
  return NextResponse.json(contentsList(work, section));
}
