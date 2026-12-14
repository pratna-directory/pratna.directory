import { NextResponse } from "next/server";
import { snippet } from "@/lib/shastra/search-snippet";

// Reads the chapters in content/shastra, which next.config.ts sends here; the index stays with the search.
export const dynamic = "force-dynamic";

/** POST { q, items: [{ slug, ref, passage, version }] }: each matched passage's words around its first match. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { q?: string; items?: Array<{ slug: string; ref: string[]; passage: number; version: string }> } | null;
  if (!body?.q || !Array.isArray(body.items)) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const snippets = body.items.slice(0, 50).map((item) => {
    try {
      return snippet(body.q!.slice(0, 500), String(item.slug), item.ref.map(String), Number(item.passage), String(item.version));
    } catch {
      return null;
    }
  });
  return NextResponse.json({ snippets });
}
