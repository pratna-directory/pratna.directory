/**
 * Writes প্রত্নশাস্ত্র's search index, content-search/<work>.json and .tsv.br (the passages, packed: see
 * src/lib/shastra/packed.ts), from content/shastra (see src/lib/shastra/search-build.ts). Run by `npm run build` before Next.js builds, so the index is made where the
 * site is built rather than committed; `npm run search-index` runs it alone, and `npm run shastra` after the texts.
 * With --if-missing (as `npm run dev` runs it), it does nothing where there's an index already.
 */
import fs from "node:fs";
import path from "node:path";
import { pack } from "../src/lib/shastra/packed.ts";
import { indexWork } from "../src/lib/shastra/search-build.ts";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "content", "shastra");
const OUT = path.join(ROOT, "content-search");
// An index from before it was packed counts as missing.
if (process.argv.includes("--if-missing") && fs.existsSync(OUT) && fs.readdirSync(OUT).some((file) => file.endsWith(".tsv.br"))) process.exit(0);
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
let total = 0;
// An unlisted work (its work.json says so) isn't on the site, so it isn't searched.
const unlisted = (slug: string) => (JSON.parse(fs.readFileSync(path.join(DIR, slug, "work.json"), "utf8")) as { unlisted?: boolean }).unlisted;
for (const slug of fs.readdirSync(DIR).filter((name) => fs.existsSync(path.join(DIR, name, "work.json")) && !unlisted(name))) {
  const { meta, lines } = indexWork(DIR, slug);
  fs.writeFileSync(path.join(OUT, `${slug}.json`), JSON.stringify(meta));
  const tsv = lines.join("\n");
  const packed = pack(tsv);
  fs.writeFileSync(path.join(OUT, `${slug}.tsv.br`), packed);
  total += packed.length;
  console.log(`${slug}: ${lines.length} lines`);
}
console.log(`search index: ${(total / 1048576).toFixed(1)} MB packed`);
