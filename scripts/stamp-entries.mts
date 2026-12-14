/**
 * Dates and versions each entry that changed since it was last stamped. Run by `npm run stamp`,
 * and before `npm test`. Only the editorial fields are rewritten, so the rest of a file keeps its
 * exact layout.
 */
import fs from "node:fs";
import path from "node:path";
import { contentHash, nextStamp, stampTime, type Stamp } from "../src/lib/data/stamp.ts";

const DATA = path.join(process.cwd(), "data");
const REGISTERS = path.join(DATA, "registers");
const STRING = String.raw`"(?:[^"\\]|\\.)*"`;

function readSatellites(slug: string): unknown[] {
  return [
    path.join(DATA, "satellites", "transliterations", `${slug}.translit.json`),
    path.join(DATA, "satellites", "translations", `${slug}.trans.json`),
  ]
    .filter((file) => fs.existsSync(file))
    .map((file) => JSON.parse(fs.readFileSync(file, "utf8")));
}

/**
 * Sets one string field in the editorial block. A missing field goes after the field named in
 * `after`, or first in the block if there's no such field.
 */
function setField(block: string, key: string, value: string, after: string, eol: string): string {
  const field = new RegExp(`("${key}"\\s*:\\s*)${STRING}`);
  if (field.test(block)) return block.replace(field, (_, start) => `${start}${JSON.stringify(value)}`);
  const line = `"${key}": ${JSON.stringify(value)}`;
  const anchor = new RegExp(`("${after}"\\s*:\\s*${STRING})(,?)`);
  if (anchor.test(block)) return block.replace(anchor, (_, previous, comma) => `${previous},${eol}    ${line}${comma}`);
  return block.replace(/\{/, `{${eol}    ${line},`);
}

const now = stampTime();
let changed = 0;

// A copy without the entries (this repository has none) has nothing to stamp.
for (const file of (fs.existsSync(REGISTERS) ? fs.readdirSync(REGISTERS) : []).filter((name) => name.endsWith(".json"))) {
  const filePath = path.join(REGISTERS, file);
  const text = fs.readFileSync(filePath, "utf8");
  const entry = JSON.parse(text);
  const slug = file.replace(/\.json$/, "");
  const stamp = nextStamp((entry.editorial ?? {}) as Stamp, contentHash(entry, readSatellites(slug)), now);
  if (!stamp) continue;

  const editorial = /"editorial"\s*:\s*\{[\s\S]*?\r?\n {2}\}/.exec(text);
  if (!editorial) {
    console.error(`${file}: no "editorial" block at the top level, so it can't be stamped`);
    process.exitCode = 1;
    continue;
  }
  let block = editorial[0];
  // Some files mix line endings, so new lines match the block they go into.
  const eol = block.includes("\r\n") ? "\r\n" : "\n";
  block = setField(block, "created_at", stamp.created_at ?? "", "", eol);
  block = setField(block, "updated_at", stamp.updated_at ?? "", "created_at", eol);
  block = setField(block, "version", stamp.version ?? "", "updated_at", eol);
  block = setField(block, "content_hash", stamp.content_hash ?? "", "version", eol);
  block = block.replace(/,(\s*\}$)/, "$1");
  const updated = text.slice(0, editorial.index) + block + text.slice(editorial.index + editorial[0].length);

  // Never write a file that no longer parses, or whose content moved.
  const check = JSON.parse(updated);
  if (contentHash(check, readSatellites(slug)) !== stamp.content_hash) {
    throw new Error(`${file}: stamping would have changed its content`);
  }
  fs.writeFileSync(filePath, updated);

  const was = (entry.editorial ?? {}) as Stamp;
  const what = !was.created_at?.trim()
    ? "new entry, dated today"
    : !was.content_hash?.trim()
      ? "fingerprint added, dates unchanged"
      : `edited, now version ${stamp.version}`;
  console.log(`stamped ${slug}: ${what}`);
  changed += 1;
}

if (changed === 0) console.log("stamp: every entry is up to date");
