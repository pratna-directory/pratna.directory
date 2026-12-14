/**
 * One-off repair of the IPA chart data (src/data/ipa-chart.json, ipa-detailed.json), kept for reference:
 * - the simple chart's ASCII g becomes IPA ɡ (U+0261);
 * - voiceless ᶑ and ʄ take the ring above, as letters with descenders do (ᶑ̊ ʄ̊);
 * - symbols on Wikipedia's charts that were missing are added (the click series, co-articulations, ejectives);
 * - affricates, double articulations and clicks are written with a tie bar (t͡s, k͡p, k͡ǀ), as the simple chart does;
 * - recordings linked from Wikimedia Commons are downloaded as their MP3 transcodes into public/assets/audio/ipa,
 *   so they play in every browser (Safari can't play Ogg) and nothing is hotlinked.
 * Run with `node scripts/ipa-data.mjs`; it can be run again safely.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const SIMPLE = path.join(ROOT, "src/data/ipa-chart.json");
const DETAILED = path.join(ROOT, "src/data/ipa-detailed.json");
const AUDIO = path.join(ROOT, "public/assets/audio/ipa");
const simple = JSON.parse(fs.readFileSync(SIMPLE, "utf8"));
const detailed = JSON.parse(fs.readFileSync(DETAILED, "utf8"));

// 1. ɡ, not g.
for (const sound of simple.sounds) if (sound.symbol === "g") sound.symbol = "ɡ";

// 2. Rings above on descenders.
const RING_BELOW = "̥";
const RING_ABOVE = "̊";
for (const group of detailed.nonpulmonic)
  for (const sound of group.sounds)
    if (/^[ᶑʄ]/u.test(sound.symbol)) sound.symbol = sound.symbol.replace(RING_BELOW, RING_ABOVE);

// 3. Missing symbols (Wikipedia has no recordings for these).
const add = (sounds, symbol, name, nameBn) => {
  if (!sounds.some((sound) => sound.symbol.replace(/͡/g, "") === symbol)) sounds.push({ symbol, name, nameBn, audio: "", id: name.replace(/[\s–-]+/g, "_") });
};
const group = (list, key, value) => list.find((each) => each[key] === value);
const plosive = group(detailed.coarticulated, "manner", "Plosive").sounds;
add(plosive, "db", "Voiced labial–alveolar plosive", "ঘোষ উভয়ৌষ্ঠ্য-দন্তমূলীয় স্পর্শধ্বনি");
add(plosive, "ʈp", "Voiceless labial–retroflex plosive", "অঘোষ উভয়ৌষ্ঠ্য-মূর্ধন্য স্পর্শধ্বনি");
add(plosive, "ɖb", "Voiced labial–retroflex plosive", "ঘোষ উভয়ৌষ্ঠ্য-মূর্ধন্য স্পর্শধ্বনি");
add(plosive, "qʡ", "Voiceless uvular–epiglottal plosive", "অঘোষ অলিজিহ্ব্য-উপজিহ্বীয় স্পর্শধ্বনি");
const nasal = group(detailed.coarticulated, "manner", "Nasal").sounds;
add(nasal, "nm", "Labial–alveolar nasal", "উভয়ৌষ্ঠ্য-দন্তমূলীয় নাসিক্যধ্বনি");
add(nasal, "ɳm", "Labial–retroflex nasal", "উভয়ৌষ্ঠ্য-মূর্ধন্য নাসিক্যধ্বনি");
const approximant = group(detailed.coarticulated, "manner", "Fricative & Approximant").sounds;
add(approximant, "ɥ̊", "Voiceless labial–palatal approximant", "অঘোষ তালব্যৌষ্ঠ্য অন্তঃস্থধ্বনি");
const ejectiveAffricates = group(detailed.nonpulmonic, "category", "Ejective Affricates").sounds;
add(ejectiveAffricates, "p̪fʼ", "Labiodental ejective affricate", "দন্তৌষ্ঠ্য ঘৃষ্ট বহিঃস্ফোটী");
add(ejectiveAffricates, "tɕʼ", "Alveolo-palatal ejective affricate", "দন্তমূলীয়-তালব্য ঘৃষ্ট বহিঃস্ফোটী");
const lateralEjectives = group(detailed.nonpulmonic, "category", "Lateral Ejectives").sounds;
add(lateralEjectives, "q𝼄ʼ", "Uvular lateral ejective affricate", "অলিজিহ্ব্য পার্শ্বিক ঘৃষ্ট বহিঃস্ফোটী");
// The click series: each place, released at the velum (k ɡ ŋ) or the uvula (q ɢ ɴ).
const clicks = group(detailed.nonpulmonic, "category", "Clicks").sounds;
const PLACES = [
  ["ʘ", "bilabial", "উভয়ৌষ্ঠ্য"],
  ["ǀ", "dental", "দন্ত্য"],
  ["ǃ", "alveolar", "দন্তমূলীয়"],
  ["𝼊", "retroflex", "মূর্ধন্য"],
  ["ǂ", "palatal", "তালব্য"],
  ["ǁ", "alveolar lateral", "দন্তমূলীয় পার্শ্বিক"],
];
const SERIES = [
  ["k", "Tenuis", ""],
  ["ɡ", "Voiced", "ঘোষ "],
  ["ŋ", "Nasal", "নাসিক্য "],
  ["q", "Uvular tenuis", "অলিজিহ্ব্য "],
  ["ɢ", "Uvular voiced", "অলিজিহ্ব্য ঘোষ "],
  ["ɴ", "Uvular nasal", "অলিজিহ্ব্য নাসিক্য "],
];
for (const [release, en, bn] of SERIES)
  for (const [click, place, placeBn] of PLACES) add(clicks, `${release}${click}`, `${en} ${place} click`, `${bn}${placeBn} শীৎকার`);
add(clicks, "ʞ", "Back-released velar click (withdrawn symbol)", "পশ্চাৎ-মুক্ত জিহ্বামূলীয় শীৎকার (প্রত্যাহৃত চিহ্ন)");

// 4. Tie bars on two-part symbols: affricates, double articulations, clicks.
const MODIFIERS = /[\p{M}ʰ-˿]/u;
const tie = (symbol) => {
  if (symbol.includes("͡")) return symbol;
  const parts = [];
  for (const char of Array.from(symbol)) {
    if (MODIFIERS.test(char) && parts.length) parts[parts.length - 1] += char;
    else parts.push(char);
  }
  return parts.length === 2 ? `${parts[0]}͡${parts[1]}` : symbol;
};
for (const row of detailed.pulmonicRows)
  if (/affricate/i.test(row.manner)) for (const cell of row.cells) for (const sound of cell.sounds) sound.symbol = tie(sound.symbol);
for (const group of detailed.coarticulated) for (const sound of group.sounds) sound.symbol = tie(sound.symbol);
for (const group of detailed.nonpulmonic)
  if (/affricate|lateral|click/i.test(group.category)) for (const sound of group.sounds) sound.symbol = tie(sound.symbol);

// 5. Recordings from Commons, as local MP3s.
const every = [
  ...simple.sounds,
  ...detailed.vowelsGrid.flatMap((row) => [...row.front, ...row.central, ...row.back]),
  ...detailed.pulmonicRows.flatMap((row) => row.cells.flatMap((cell) => cell.sounds)),
  ...detailed.coarticulated.flatMap((each) => each.sounds),
  ...detailed.nonpulmonic.flatMap((each) => each.sounds),
];
const failed = [];
for (const sound of every) {
  // An original on Commons, or the MP3 transcode an earlier run fell back to (…/transcoded/a/ab/File.ogg/File.ogg.mp3).
  const match = sound.audio?.match(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(?:transcoded\/)?(\w)\/(\w\w)\/([^/]+)(?:\/[^/]+\.mp3)?$/);
  if (!match) continue;
  const [, a, ab, file] = match;
  sound.audio = `https://upload.wikimedia.org/wikipedia/commons/${a}/${ab}/${file}`;
  const name = `${decodeURIComponent(file).replace(/\.[^.]+$/, "").replace(/[^\p{L}\p{N}_-]+/gu, "_")}.mp3`;
  const target = path.join(AUDIO, name);
  if (!fs.existsSync(target)) {
    // The original file (Commons rate-limits its on-the-fly MP3 transcodes), converted here with ffmpeg.
    const url = sound.audio;
    const original = path.join(AUDIO, `.download${path.extname(decodeURIComponent(file))}`);
    try {
      execFileSync("curl", ["-sfL", "-A", "pratna-ipa-chart/1.0 (static site build)", "-o", original, url], { stdio: "pipe" });
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", original, "-vn", "-codec:a", "libmp3lame", "-q:a", "5", target], { stdio: "pipe" });
    } catch {
      // Commons rate-limits bulk downloads (429): until a later run fetches it, the page plays Commons' own MP3
      // transcode, which every browser can, unlike the Ogg original.
      fs.rmSync(target, { force: true });
      failed.push(sound.symbol);
      sound.audio = /\.mp3$/i.test(file) ? url : `https://upload.wikimedia.org/wikipedia/commons/transcoded/${a}/${ab}/${file}/${file}.mp3`;
      continue;
    } finally {
      fs.rmSync(original, { force: true });
      // Gently: Commons asks clients not to hurry.
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
    }
  }
  sound.audio = `/assets/audio/ipa/${encodeURIComponent(name)}`;
}

fs.writeFileSync(SIMPLE, JSON.stringify(simple, null, 2) + "\n");
fs.writeFileSync(DETAILED, JSON.stringify(detailed, null, 2) + "\n");
console.log(`ipa data written; ${failed.length} recordings could not be fetched${failed.length ? ":\n  " + failed.join("\n  ") : ""}`);
