// Draws the app icons for the PWA from the site's glyph. Run from the project root after changing
// the glyph: node scripts/make-app-icons.mjs
// Uses sharp, which Next.js already installs for image optimisation.
import fs from "node:fs";
import sharp from "sharp";

const INK = "#FDFCF7";
const GROUND = "#4B0101";

/** The glyph from src/app/icon.svg, scaled by `scale` about the centre of a 100×100 square. */
function glyph({ scale = 1, round = false } = {}) {
  const offset = 50 - 50 * scale;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" ${round ? 'rx="22"' : ""} fill="${GROUND}"/>
  <g transform="translate(${offset} ${offset}) scale(${scale})" fill="none" stroke="${INK}" stroke-width="9">
    <path d="M30 30H70"/><path d="M50 10V50"/><path d="M34.5 50V90"/>
    <path d="M30 54.5H70"/><path d="M65.5 50V90"/><path d="M30 85.5H70"/>
  </g>
</svg>`;
}

async function write(file, svg, size) {
  await sharp(Buffer.from(svg), { density: 600 }).resize(size, size).png({ compressionLevel: 9 }).toFile(file);
  console.log(`Wrote ${file} (${size}×${size})`);
}

fs.mkdirSync("public/icons", { recursive: true });
// "any": the glyph a little inside the square, as the browser tab icon draws it.
await write("public/icons/icon-192.png", glyph({ scale: 0.86 }), 192);
await write("public/icons/icon-512.png", glyph({ scale: 0.86 }), 512);
// "maskable": phones crop these to a circle or squircle, so the glyph keeps inside the middle 60%.
await write("public/icons/maskable-512.png", glyph({ scale: 0.6 }), 512);
// iOS rounds the corners itself, and doesn't like transparency.
await write("src/app/apple-icon.png", glyph({ scale: 0.8 }), 180);
