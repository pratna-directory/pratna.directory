import { NextResponse } from "next/server";
import { search } from "@/lib/shastra/search-index";

// Runs per request, on the index in content-search/ (next.config.ts sends it here, and only here).
export const dynamic = "force-dynamic";

/** GET ?q=…&offset=0: the passages matching a query, thirty at a time, with counts by work. */
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = (params.get("q") ?? "").slice(0, 500);
  const offset = Math.max(0, Number(params.get("offset")) || 0);
  return NextResponse.json(search(query, offset, 30), { headers: { "Cache-Control": "public, max-age=300" } });
}
