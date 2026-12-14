import { NextResponse, type NextRequest } from "next/server";
import routes from "../content/shastra/routes.json";

/**
 * প্রত্নশাস্ত্র's chapters are rendered the first time they're opened and kept after, so an address that names no
 * chapter must be turned away before that happens: otherwise it would be rendered, kept, and answered with 200,
 * since the site's loading screen starts the response before the page can say it's missing. Only chapter
 * addresses come here; see the matcher.
 */
const CHAPTERS = new Map(Object.entries(routes as Record<string, string[]>).map(([work, refs]) => [work, new Set(refs)]));

export function proxy(request: NextRequest) {
  const [, , work, ...ref] = decodeURIComponent(request.nextUrl.pathname).split("/");
  if (CHAPTERS.get(work)?.has(ref.join("/"))) return NextResponse.next();
  return NextResponse.rewrite(new URL("/_not-found", request.url), { status: 404 });
}

export const config = { matcher: ["/shastra/:work/:ref+"] };
