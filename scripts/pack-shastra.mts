/**
 * Writes প্রত্নশাস্ত্র's chapters compressed for the live site: each content/shastra/<work>/chapters/<ref>.json as
 * content-packed/<work>/<ref>.json.br (see src/lib/shastra/packed.ts). Run by `npm run build` before Next.js
 * builds, like the search index, and not committed; content/shastra stays plain JSON, which `npm run dev` reads.
 */
import fs from "node:fs";
import path from "node:path";
import { PACKED_DIR, pack } from "../src/lib/shastra/packed.ts";

const DIR = path.join(process.cwd(), "content", "shastra");
fs.rmSync(PACKED_DIR, { recursive: true, force: true });
let raw = 0;
let packed = 0;
// An unlisted work (its work.json says so) isn't on the site, so it isn't packed.
const unlisted = (slug: string) => (JSON.parse(fs.readFileSync(path.join(DIR, slug, "work.json"), "utf8")) as { unlisted?: boolean }).unlisted;
for (const slug of fs.readdirSync(DIR).filter((name) => fs.existsSync(path.join(DIR, name, "chapters")) && !unlisted(name))) {
  fs.mkdirSync(path.join(PACKED_DIR, slug), { recursive: true });
  for (const file of fs.readdirSync(path.join(DIR, slug, "chapters"))) {
    const data = fs.readFileSync(path.join(DIR, slug, "chapters", file));
    const out = pack(data);
    fs.writeFileSync(path.join(PACKED_DIR, slug, `${file}.br`), out);
    raw += data.length;
    packed += out.length;
  }
}
console.log(`chapters packed: ${(raw / 1048576).toFixed(1)} MB as ${(packed / 1048576).toFixed(1)} MB`);
