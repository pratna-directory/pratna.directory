newsreader-roman.woff2 and newsreader-italic.woff2 are Newsreader by Production Type (github.com/google/fonts,
ofl/newsreader; the originals in assets/fonts/newsreader), patched by scripts/patch-newsreader.py: its optical size
pinned at the default, as Google Fonts serves it; 137 accented letters built from its own letters and marks, with a
ccmp feature taking them apart again so the marks sit by its anchors (ḥ ṃ ṇ ṭ ḍ ṣ ẓ ḷ ṛ ṝ ḹ ṅ ḏ ṯ ḫ…); the tilde below and
the overline; subscript figures, ₓ and ⁺ from a heavier weight's figures, scaled; ɱ as one outline, m's with the dotless j's descender in place of its right foot; ʾ ʿ drawn as
half rings; ʻ ˊ ˋ; and anchors for a further mark on its accented letters and on ŋ, ə, the capitals and the tall letters.
License: SIL Open Font License 1.1. Production Type's name isn't reserved, but a modified font should be renamed before
it's distributed beyond the site.

noto-serif-ipa.woff2 is Noto Serif Regular, subset by Google Fonts to the IPA repertoire.
Regenerate it with: node scripts/fetch-ipa-font.js
License: SIL Open Font License 1.1 (https://openfontlicense.org)
Copyright 2012 Google Inc. All Rights Reserved. Noto is a trademark of Google Inc.

cuneiform-ob.woff2 is Cuneiform OB 1.0 by Steve Tinney (2009), based on Cuneiform Composite by Steve
Tinney and Michael Everson, converted unchanged from TrueType to WOFF2 for the web.
Source: http://cdl.museum.upenn.edu/cuneifonts.html
License: SIL Open Font License 1.1 (https://openfontlicense.org). "CuneiformOB" is a Reserved Font Name.

public/fonts/reader/ (the reading pages' font menus, loaded only when a reader picks one)
  Built by scripts/build-reader-fonts.py from assets/fonts, each cut to the scripts it's offered for: Charis, Gentium,
  Andika and Ezra SIL (SIL Open Font License), CMU (Computer Modern Unicode, OFL), DejaVu (Bitstream Vera licence),
  OpenDyslexic (OFL), Tibetan Machine Uni (GPL with font exception).

public/fonts/unicode/ (Unicode pages' font switcher, loaded only when a reader picks one)
  GNU Unifont 18.0.01 (unifont, unifont_upper, unifont_t, unifont_jp, unifont_csur), https://unifoundry.com/unifont/
    Dual licence: SIL Open Font License 1.1, or GNU GPL 2+ with the GNU font embedding exception.
  Last Resort High-Efficiency 18.000, Unicode, Inc., https://github.com/unicode-org/last-resort-font
    SIL Open Font License 1.1.
  Split into WOFF2 pieces with unicode-range by scripts/build-unicode-fonts.py, from the originals in
  vendor/fonts (kept out of git). The licence notices stay in each font's name table.

src/fonts/og/ (link-preview images only, read when the site is built; see src/lib/og)
  TiroBangla-Regular.ttf: Tiro Bangla by Tiro Typeworks, from github.com/google/fonts (ofl/tirobangla).
    SIL Open Font License 1.1. The same font the site uses for Bengali, as TTF, since HarfBuzz and resvg
    read no WOFF2.
  NotoSerifIPA.ttf: the site's own noto-serif-ipa.woff2 above, converted to TTF with fontTools, unchanged.
    SIL Open Font License 1.1.

