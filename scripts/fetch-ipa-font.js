// Regenerates src/fonts/noto-serif-ipa.woff2. Run from the project root.
//
// next/font/google can't serve IPA reliably: Google's Noto Serif subsets omit marks such as
// the U+0361 tie bar, and a letter and its mark must shape in one font file or the cluster
// falls back to another typeface. This asks for a single file holding the whole repertoire.
// Google ignores `text=` past roughly 800 characters, so only IPA-relevant Latin is included.
const fs = require("fs");

const RANGES = [
  [0x20, 0x7e],
  [0xa0, 0xff],
  [0x127, 0x127],
  [0x14b, 0x14b],
  [0x153, 0x153],
  [0x1c0, 0x1c3],
  [0x1ce, 0x1ce],
  [0x250, 0x2ff], // IPA extensions, spacing modifiers, tone letters
  [0x300, 0x36f], // combining diacritics, including the tie bar
  [0x1d00, 0x1d7f], // phonetic extensions
  [0x2016, 0x2016],
  [0x203f, 0x203f],
  [0x2191, 0x2193],
  [0x2197, 0x2198],
];

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

async function main() {
  let text = "";
  for (const [from, to] of RANGES) {
    for (let code = from; code <= to; code++) text += String.fromCodePoint(code);
  }

  const cssUrl = `https://fonts.googleapis.com/css2?family=Noto+Serif&text=${encodeURIComponent(text)}`;
  const css = await (await fetch(cssUrl, { headers: { "User-Agent": USER_AGENT } })).text();
  const urls = [...css.matchAll(/url\((https:[^)]+)\)/g)].map((match) => match[1]);
  if (urls.length !== 1) throw new Error(`Expected one font file, got ${urls.length}`);

  const response = await fetch(urls[0], { headers: { "User-Agent": USER_AGENT } });
  const font = Buffer.from(await response.arrayBuffer());
  fs.mkdirSync("src/fonts", { recursive: true });
  fs.writeFileSync("src/fonts/noto-serif-ipa.woff2", font);
  console.log(`Wrote src/fonts/noto-serif-ipa.woff2 (${font.length} bytes)`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
