# Plan: an Arabic calligraphy tool for প্রত্নলিপি (from CalliPro)

Source studied: `CalliPro.apk` (package `com.diwan.muhtarifalkhat2`, "Muhtarif al-Khat" by Diwan). Unpacked outside the repository; nothing from it is in it.

## 1. What CalliPro is

An Arabic-calligraphy designer. Type text, pick a Diwan font (Thuluth, Naskh Mishafi, Kufi, Diwani, Farisi, Waseem, Muna…), get calligraphic shaping with swashes, stacked ligatures and kashida; place diacritics and ornaments; lay it out on a canvas with layers, colours and a background; export PNG / PDF / SVG; share.

### Stack
- **Cordova** shell (Android WebView). All logic is JavaScript in `assets/www`: jQuery, AngularJS + Onsen UI, paper.js (shape layers), opentype.js (outlines), jsPDF + svg2pdf + canvg (export), spectrum (colour picker), pinchzoom/hammer. Java side is only plugins (file picker, camera, share, Facebook SDK).
- `js/script.min1.js` (390 KB, minified) is the app. `min2` is a near-copy; `index.html`/`indexPhone.html` are tablet/phone layouts; `css/ar|en|id.css` are Arabic / English / Indonesian UIs.
- No licence check, no in-app purchase, no server calls. Only Facebook Graph (photo share). Everything runs offline.

### The three layers that matter

**1. Fonts are Apple AAT, not OpenType.** Each Diwan font ships twice:

| File | Tables | Role |
|---|---|---|
| `Diwan Thuluth.ttf` | `mort` (708 KB), `kern`, `just`, `feat`, `prop`, `cmap`, no outlines | The layout brain: contextual substitution, ligatures, kerning, justification, feature list. Used only by the native engine. |
| `Diwan Thuluth-glyphs.ttf` | `glyf`, `loca`, `cmap`, `hmtx`, `post` | The outlines. Same glyph IDs (2397/2398). Its `cmap` also maps **U+E001..U+E95C to glyph IDs** (U+E000 + glyphID), so any glyph can be drawn by index as a Private Use character, in CSS or `opentype.js`. |

Only 14 Diwan fonts are AAT. `Diwan Muna` and a few others are plain OpenType (`GSUB`/`GDEF`). `ThuluthHS` ("hand set") has **no layout tables at all**: it is a bare glyph bank of 1,156 glyphs.

**2. The shaping engine is a WebAssembly/asm.js build** (`js/FontEngineJS.js`, Emscripten, 945 KB). Its exports, as the JS calls them:

```
loadFont(path, …)             getFontAscent/Descent/Height/UnitsPerEm
getAllFeaturesInfo(font, buf)  isGXFont, getFontAdvanceWidthFromUnicode
processGlyphArray(…)          mort state machines + kern → glyph IDs, positions
processGlyphArrayEX(…)        same, with per-run feature on/off (GXFormatRun)
processGlyphArrayHS(…)        "hand-set" mode: caller supplies glyph IDs
justifyLine(…)                'just' table: stretch/kashida to fill a line width
```

It is a small reimplementation of Apple's ATS/Core Text behaviour (`mort`, `kern`, `just`, `feat`), not HarfBuzz. The JS wrapper `TEngine` adds the rest: its own **bidi** (`BIDI.Reorder`, `arrPLevels`, bracket mirroring), word and line breaking, alignment (left/right/centre/justify/full-justify), per-run formatting, and the layer positions.

The feature IDs it exposes are Apple `feat` types: `LIGATURES=1`, `CONTEXTUAL_FORMS=1300`, `CHAR_ALTERNATIVES=1200`, `DIACRITICS_ALTERNATIVES=1400`, `DIACRITICS_LEVEL=1600`, `WIDE_FORMS=1900`. Each is a list of settings the user toggles per selection (`gxFrmtRuns`: feature, setting, charIndex, nChars).

**3. The "hand set" glyph picker** (`js/ThuluthHSGlyphs.js`). `thuluthHSGlyphsIndex` groups the 1,156 glyphs by letter (Alef, Beh/Teh/Theh, Jeem/Hah/Khah, …, plus marks and tashkeel), each with the English name, Arabic name, Indonesian name and a list of glyph IDs. The user taps a letter shape from a gallery, and it is placed as a free **glyph layer** (a paper.js shape from the glyph outline) that can be moved, rotated, scaled, and recoloured. This is how real calligraphers compose a panel: they do not type text, they pick shapes.

### Everything else
- A **layer model**: text layers, glyph layers, symbol layers (`img/symbols`: 46 ornaments: stars, florals, animals, cups, oud), shape layers. Each has a transform, colour, shadow, and z-order. Undo/redo stack. Designs saved to `localStorage` (42 call sites) plus files via Cordova.
- **Export**: `SVGExport` builds an SVG where each glyph is a `<path id="Font_glyphId">` in `<defs>` and the layers `<use>` them (via `opentype.Font.glyphs.get(id).getPath()`); PDF through svg2pdf/jsPDF; PNG via canvas.
- `md5` is used to hash design/asset names, not for licensing.

## 2. What we may and may not reuse

**Do not copy.** CalliPro, its Diwan fonts, the glyph-index tables, the ornaments and the icons are proprietary. This plan reuses **ideas and file formats** (AAT, glyph-by-PUA, hand-set bank), not code or data. Nothing from the APK goes into `public/` or `data/`.

Fonts with open licences that suit the same work, and that the site probably has or can add (check `src/lib/fonts` for what is on-demand already): **Amiri** (SIL OFL; Naskh with many OpenType alternates and a Quran set), **Scheherazade New** (OFL; has the most complete set of alternates), **Noto Naskh/Kufi Arabic** (OFL), **Aref Ruqaa** (Ruqʿah), **Lateef**, **Reem Kufi**, **Rakkas**, **Mada**. Real Thuluth / Diwani would need a licensed font or a newly drawn one.

## 3. How it fits in the site

The lipi tools are currently four cards in `src/components/unicode/LipiTools.tsx` (Unicode map, Han, cuneiform, Bijoy). Each tool is a route under `src/app/lipi/<tool>/page.tsx`, backed by a pure module in `src/lib/<tool>/` with `node --test` tests, labels in `UL` (`src/lib/unicode/labels.ts`), and an on-demand font from `onDemandFor(...)`.

Add a **fifth tool: `/lipi/calligraphy`** (`খত্ত` / "Calligraphy"; mark: ﷲ or the letter ب in Amiri).

Two modes, shipped in two stages, because they have very different cost.

### Stage 1: Typeset (small, ships first)

Type Arabic (or Persian/Urdu/Ottoman), choose one of the open fonts, and get:
- live shaping with **HarfBuzz** (`harfbuzzjs` is already a dependency, used for the Unicode tool), with per-selection OpenType feature toggles (`ss01…`, `salt`, `cv##`, `calt`, `liga`, `dlig`, `curs`, `ccmp`, `mark`, `mkmk`). The feature list is read from the font's GSUB the way CalliPro reads `feat`, so the UI is data-driven;
- **kashida** (tatweel) justification of a line to a width: HarfBuzz has no `just` support, so implement it as insertion of U+0640 at the places the Arabic justification rules give, scaling via the font's `GSUB` `jalt` if present;
- tashkeel level slider (strip / keep / add on top), as `DIACRITICS_LEVEL`;
- size, colour, background, alignment; export **SVG** (glyph outlines as paths, so the file needs no font) and **PNG**.

This reuses the `ui → pure lib → test` shape of the Bijoy and cuneiform tools.

### Stage 2: Hand-set glyph bank (the signature feature)

- Build a **glyph-bank index** for each open font: for each glyph name from `post`/GSUB, group by base letter (Alef, Ba-family, Jim-family, …) using Unicode `AGL`/the glyph's `cmap` source and the GSUB feature that produces it (init/medi/fina/isol, `salt`, `ss`, `cv`). A build script writes `data/lipi/calligraphy/<font>.json`: `{ letter groups: [{ id, name:{bn,en,ar}, glyphs: [glyphId, …] }] }`, the same shape as `thuluthHSGlyphsIndex`.
- A gallery to pick glyphs by letter family, and a **canvas** where each picked glyph is a draggable, rotatable, scalable path layer (plain SVG + pointer events; no paper.js needed). Undo/redo, layer order, colour, export to SVG.
- This is where the site's own interest lies: it shows each letter's forms across fonts and scripts and links to the Unicode map entry for the character.

### Out of scope (decide later)
- Pixel-level clone of the AAT engine (`mort`/`just`). Only needed if we ship a Diwan-style AAT font, which we cannot license.
- Camera/background-photo, Facebook share, ornaments library.
- Saving designs: use `localStorage`/file download, not a server.

## 4. Work items

1. **Spike (½ day):** take Amiri + Scheherazade New, shape a Qur'anic line with `harfbuzzjs`, draw glyph outlines to SVG with the existing glyph-path code; check bidi and mark positioning against the browser. Confirms HarfBuzz is enough. (HarfBuzz reads AAT `morx`/`kerx` but not the older `mort`; this only matters if an AAT font is added later, and then a one-off `mort → morx` converter is the way, not a port of CalliPro's engine.)
2. `src/lib/calligraphy/shape.ts`: `shape(text, font, features, size) → { glyphs: [{ id, x, y, advance, cluster }], width }`, plus `features.ts` (list a font's features and settings with names) and `kashida.ts`. Tests in the style of `bijoy.test.ts`.
3. `src/lib/calligraphy/svg.ts`: glyph run → one SVG string; PNG via `@resvg/resvg-js` for tests, `canvas` in the browser.
4. `src/app/lipi/calligraphy/page.tsx` + `src/components/lipi/Calligraphy*.tsx`; card in `LipiTools.tsx`, grid becomes `md:grid-cols-5` or wraps at 3; `UL.page.calligraphy_tab` label with Bengali (plain Bengali, per the site rule) and English.
5. Font loading: add the OFL fonts to `onDemandFor`, one at a time, with their licence files beside them (as with Hyperglot's `NOTICE`/`LICENSE`).
6. **Stage 2**: `scripts/build-calligraphy.mts` (glyph-bank index per font), then the picker and canvas components.
7. Docs: `data/lipi/README.md` section for `data/lipi/calligraphy/`; a line in `docs/` describing the tool.

## 5. Risks
- **Licence** (above): the biggest one. Do not ship Diwan fonts or CalliPro assets.
- **Arabic correctness**: bidi, digit shapes, mark stacking; use HarfBuzz and the browser's own bidi (`dir="rtl"` + `unicode-bidi`), not a hand-rolled one like CalliPro's.
- **Page weight**: Arabic display fonts are 100 KB to 1 MB; load on demand per selected font as the Han/cuneiform tools already do.
- **Scope**: Stage 2's canvas is a mini design program. Keep it to one panel, one undo stack, SVG export.
