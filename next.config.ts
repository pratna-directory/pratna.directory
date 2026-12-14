import type { NextConfig } from "next";
import { redisSettings } from "./src/lib/submissions/redis";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // No AGENTS.md: `next dev` would otherwise write one, with instructions for coding agents.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // The link-preview images are drawn with resvg, a native module, and HarfBuzz, which loads its WebAssembly from
  // beside itself: both have to be loaded as they are, not bundled.
  serverExternalPackages: ["@resvg/resvg-js", "harfbuzzjs"],
  outputFileTracingExcludes: {
    // People's details are written here at runtime, and must never ship in a deployment bundle. Turbopack would also
    // send HarfBuzz's subsetter and its types, which nothing here uses.
    "*": ["submissions/**", "node_modules/harfbuzzjs/dist/harfbuzz-subset.wasm", "node_modules/harfbuzzjs/dist/*.d.mts"],
  },
  // Pages that run on request, such as the homepage's search and the admin pages, read the entry
  // files as they run. On a host like Vercel, only files listed here reach the server.
  outputFileTracingIncludes: {
    "/**": ["./data/**/*"],
    // The calligraphy tool's fonts are read from disk as it shapes.
    "/api/lipi/calligraphy": ["./src/fonts/calligraphy/*", "./vendor/diwan/*"],
    "/api/lipi/calligraphy/bank": ["./src/fonts/calligraphy/diwan-thuluth-hs-glyphs.ttf"],
    // প্রত্নশাস্ত্র's texts are found only as the code runs (src/lib/shastra/packed.ts), so these lines alone decide
    // which function gets which: the chapters, packed (content-packed, built with the site), with the works'
    // descriptions to the chapter pages, rendered on first visit, and to the search's excerpts; the search index
    // (content-search, built too) to the search. The plain chapters in content/shastra go to none: they're for
    // building and `npm run dev`. Each function stays well under the host's size limit. These keys (and the
    // excludes' too) match any route containing them, so this one names the chapters' route exactly, brackets
    // escaped: "/shastra/**" would match /api/shastra/search too.
    "/shastra/\\[work\\]/\\[...ref\\]": ["./content-packed/**/*", "./content/shastra/*/work.json"],
    // The library's contents (/shastra, which reads ?view= and so runs on request) and the search page's codes for a
    // book's parts read every work's description. Without this they found no works once deployed, and showed empty
    // shelves. The key matches the search's route too, which takes the descriptions' 7.5 MB along.
    "/shastra": ["./content/shastra/*/work.json"],
    "/api/shastra/search": ["./content-search/**/*"],
    "/api/shastra/snippets": ["./content-packed/**/*", "./content/shastra/*/work.json"],
    // The Unicode pages' frame reads the database's date and version (src/components/unicode/UnicodeFrame.tsx).
    "/unicode": ["./public/unicode/meta.json"],
    "/lipi/bijoy": ["./public/unicode/meta.json"],
    "/lipi/cuneiform": ["./public/unicode/meta.json"],
    "/lipi/han": ["./public/unicode/meta.json"],
    // The link-preview images' fonts (src/lib/og/text.ts). The other images are all drawn when the site is built.
    "/og/shastra": ["./src/fonts/og/*"],
  },
  // The service worker is checked for updates on every visit, so a new version reaches people
  // as soon as it's deployed.
  async headers() {
    return [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] }];
  },
  // The Harivaṃśa and the Ṛgveda's khila were works of their own before they went into the Mahābhārata and the
  // Ṛgveda as khila; their old addresses lead to the same chapters there.
  //
  // প্রত্নকোষ's index moved from /browse to /kosha, and its search from the homepage (/?q=...) with it.
  //
  // The Han characters, cuneiform and Bijoy pages moved from /unicode/... to /lipi/....
  async redirects() {
    return [
      { source: "/browse", destination: "/kosha", permanent: true },
      ...["q", "concept", "sound", "gender", "browse"].map((key) => ({
        source: "/",
        has: [{ type: "query" as const, key }],
        destination: "/kosha",
        permanent: true,
      })),
      { source: "/shastra/harivamsha", destination: "/shastra/mahabharata#within", permanent: true },
      { source: "/shastra/harivamsha/:parvan(1|2|3)/:adhyaya", destination: "/shastra/mahabharata/hv:parvan/:adhyaya", permanent: true },
      { source: "/shastra/rigveda-khila", destination: "/shastra/rigveda#within", permanent: true },
      { source: "/shastra/rigveda-khila/:book(1|2|3|4|5)/:hymn", destination: "/shastra/rigveda/kh:book/:hymn", permanent: true },
      // প্রত্নলিপি's tools moved from the Unicode section to its own addresses; their queries go with them.
      { source: "/unicode/rsindex", destination: "/lipi/han", permanent: true },
      { source: "/unicode/cuneify", destination: "/lipi/cuneiform", permanent: true },
      { source: "/unicode/bijoy", destination: "/lipi/bijoy", permanent: true },
    ];
  },
  env: {
    // Vercel keeps no files between requests, so there the forms need Redis to save to. Without it
    // they show as closed instead of losing what people send. Read at build time, so after adding
    // Redis on Vercel, redeploy.
    SUBMISSIONS_CLOSED: process.env.VERCEL && !redisSettings() ? "1" : "",
  },
};

export default nextConfig;
