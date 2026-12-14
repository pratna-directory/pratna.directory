Fonts for /lipi/calligraphy. Each is one file, layout and outlines together.

noto-nastaliq-urdu.ttf: Noto Nastaliq Urdu 4, SIL Open Font License (NotoNastaliqUrdu-OFL.txt), from
github.com/notofonts/notofonts.github.io.
noto-kufi-arabic.ttf: Noto Kufi Arabic Regular, SIL OFL, github.com/notofonts/notofonts.github.io (same OFL as NotoNastaliqUrdu-OFL.txt).
reem-kufi.ttf: Reem Kufi (variable, default weight), SIL OFL, github.com/google/fonts/tree/main/ofl/reemkufi.
layla-thuluth.ttf: Layla Thuluth 2.0-1 by Mohammed Isam, SIL OFL per fontlibrary.org (fontlibrary.org/font/layla-thuluth);
  LaylaThuluth-FONTLOG.txt is the family's log. Its own "liga" ligatures draw blank (الله, for one), so that feature starts
  switched off for it (defaultOff in src/lib/calligraphy/fonts.ts).

The tool also takes two-file fonts (layout in NAME.ttf, outlines in NAME-glyphs.ttf, the same glyph numbers) and fonts
laid out by Apple's `mort` tables (src/lib/calligraphy/aat.ts); src/lib/calligraphy/fonts.ts lists the fonts.
