import { NextResponse } from "next/server";
import { BANK_GROUPS, bankGroup, hasBank } from "@/lib/calligraphy/bank";

export const runtime = "nodejs";

/** The bank's groups (no query), or one group's glyphs with their outlines (?group=lam). */
export async function GET(request: Request) {
  if (!hasBank()) return NextResponse.json({ error: "font" }, { status: 503 });
  const id = new URL(request.url).searchParams.get("group");
  if (!id) return NextResponse.json({ groups: BANK_GROUPS });
  const group = await bankGroup(id);
  if (!group) return NextResponse.json({ error: "group" }, { status: 404 });
  // The bank never changes between deploys.
  return NextResponse.json(group, { headers: { "Cache-Control": "public, max-age=86400" } });
}
