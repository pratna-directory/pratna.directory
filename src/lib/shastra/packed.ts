/**
 * প্রত্নশাস্ত্র's large files as the live site keeps them: Brotli-compressed, about a quarter of the size, so the
 * functions that read them stay well under the host's size limit. Unpacking a chapter takes a millisecond or two,
 * once, when its page is first rendered; the search index, once per work when the search starts.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

/**
 * A folder of the project, named as the code runs. The build's tracing follows folder paths written out in the code
 * and sends all they hold with every function that imports them, so প্রত্নশাস্ত্র's texts would go, plain and packed,
 * to every page that lists a work. Named this way the tracing can't follow them, and next.config.ts sends each
 * function only what it reads.
 */
export const runtimePath = (...parts: string[]) => path.join(/* turbopackIgnore: true */ process.cwd(), ...parts);

/** The chapters, packed by `npm run build` (scripts/pack-shastra.mts): content-packed/<work>/<ref>.json.br. */
export const PACKED_DIR = runtimePath("content-packed");

/** Brotli at quality 9: nearly what 11 gives, many times faster to build. */
export function pack(data: Buffer | string): Buffer {
  return zlib.brotliCompressSync(data, {
    params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: Buffer.byteLength(data) },
  });
}

/** A packed file's text, or null where there's none. */
export function readPacked(file: string): string | null {
  return fs.existsSync(file) ? zlib.brotliDecompressSync(fs.readFileSync(file)).toString("utf8") : null;
}
