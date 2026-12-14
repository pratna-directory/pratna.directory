"""Builds public/fonts/unicode from GNU Unifont and Last Resort, for the Unicode pages' font switcher.

    python scripts/build-unicode-fonts.py [source folder]

Needs fontTools with brotli (pip install fonttools brotli). The source folder, vendor/fonts by default (kept out of
git), holds unifont-18.0.01.otf, unifont_upper-18.0.01.otf, unifont_t-18.0.01.otf, unifont_jp-18.0.01.otf,
unifont_csur-18.0.01.otf (https://unifoundry.com/unifont/) and LastResortHE-Regular.ttf
(https://github.com/unicode-org/last-resort-font). Both are under the SIL Open Font License 1.1; Unifont is also
under the GPL 2+ with the font embedding exception.

Unifont is split by range, each piece with its unicode-range, so a page only downloads the pieces for the
characters it shows. The Taiwanese and Japanese variants keep only the characters they draw differently, layered
over the standard pieces. It writes the WOFF2 files and fonts.css, which the pages load only when a reader picks
one of these fonts.
"""

import copy
import os
import sys

from fontTools import subset
from fontTools.pens.recordingPen import RecordingPen
from fontTools.ttLib import TTFont

SOURCE = sys.argv[1] if len(sys.argv) > 1 else "vendor/fonts"
OUT = "public/fonts/unicode"
URL = "/fonts/unicode"

UNIFONT = "unifont-18.0.01.otf"
UPPER = "unifont_upper-18.0.01.otf"
VARIANTS = {"t": "unifont_t-18.0.01.otf", "jp": "unifont_jp-18.0.01.otf"}
CSUR = "unifont_csur-18.0.01.otf"
LAST_RESORT = "LastResortHE-Regular.ttf"

# Pieces of the Basic Multilingual Plane, and of the planes above it. The big ones are the CJK ideographs,
# Hangul syllables and Tangut, which most pages never need.
BMP_PIECES = [
    ("bmp-scripts", 0x0000, 0x1FFF),
    ("bmp-symbols", 0x2000, 0x2E7F),
    ("bmp-cjk-symbols", 0x2E80, 0x33FF),
    ("bmp-cjk-ext-a", 0x3400, 0x4DBF),
    ("bmp-cjk", 0x4DC0, 0x9FFF),
    ("bmp-yi-hangul-jamo", 0xA000, 0xABFF),
    ("bmp-hangul", 0xAC00, 0xD7FF),
    ("bmp-forms", 0xE000, 0xFFFF),
]
UPPER_PIECES = [
    ("smp-scripts", 0x10000, 0x16FFF),
    ("smp-tangut", 0x17000, 0x18FFF),
    ("smp-scripts-2", 0x19000, 0x1BFFF),
    ("smp-symbols", 0x1C000, 0x1FFFF),
    ("sip", 0x20000, 0x2FFFF),
    ("tip", 0x30000, 0x3FFFF),
    ("ssp", 0xE0000, 0xEFFFF),
]
PUA = [(0xE000, 0xF8FF), (0xF0000, 0xFFFFD), (0x100000, 0x10FFFD)]


def ranges(cps):
    """Code points as the shortest unicode-range list."""
    out = []
    start = previous = None
    for cp in sorted(cps):
        if start is None:
            start = previous = cp
        elif cp == previous + 1:
            previous = cp
        else:
            out.append((start, previous))
            start = previous = cp
    if start is not None:
        out.append((start, previous))
    return ", ".join(f"U+{a:04X}" if a == b else f"U+{a:04X}-{b:04X}" for a, b in out)


def write_subset(source, cps, name):
    """A WOFF2 holding only these code points; returns its size in bytes."""
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["*"]
    options.name_IDs = ["*"]  # Keeps the copyright and licence notices in the font.
    options.notdef_outline = True
    options.glyph_names = False
    font = TTFont(source)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=cps)
    subsetter.subset(font)
    path = os.path.join(OUT, f"{name}.woff2")
    font.flavor = "woff2"
    font.save(path)
    return os.path.getsize(path)


def outlines(font):
    """Each code point's drawing, to compare one font's glyphs with another's."""
    glyphs = font.getGlyphSet()
    drawings = {}
    for cp, glyph in font.getBestCmap().items():
        pen = RecordingPen()
        glyphs[glyph].draw(pen)
        drawings[cp] = (glyphs[glyph].width, tuple((op, tuple(args)) for op, args in pen.value))
    return drawings


def face(family, name, cps=None, span=None):
    """A face for part of a family: its unicode-range is a whole span, or exactly the code points it has."""
    covered = f"U+{span[0]:04X}-{span[1]:04X}" if span else ranges(cps)
    return (
        "@font-face {\n"
        f'  font-family: "{family}";\n'
        f'  src: url("{URL}/{name}.woff2") format("woff2");\n'
        "  font-display: swap;\n"
        f"  unicode-range: {covered};\n"
        "}\n"
    )


def main():
    os.makedirs(OUT, exist_ok=True)
    for file in os.listdir(OUT):
        if file.endswith(".woff2") or file == "fonts.css":
            os.remove(os.path.join(OUT, file))

    base_font = TTFont(os.path.join(SOURCE, UNIFONT))
    base_cmap = set(base_font.getBestCmap())
    upper_cmap = set(TTFont(os.path.join(SOURCE, UPPER)).getBestCmap())

    # The standard pieces, which every Unifont family shares.
    pieces = []
    total = 0
    for name, low, high in BMP_PIECES:
        cps = [cp for cp in base_cmap if low <= cp <= high]
        if cps:
            total += write_subset(os.path.join(SOURCE, UNIFONT), cps, f"unifont-{name}")
            pieces.append((f"unifont-{name}", (low, high)))
    for name, low, high in UPPER_PIECES:
        # Unifont's own file has a few characters above the BMP; the upper file has the rest.
        cps = [cp for cp in upper_cmap if low <= cp <= high]
        if cps:
            total += write_subset(os.path.join(SOURCE, UPPER), cps, f"unifont-{name}")
            pieces.append((f"unifont-{name}", (low, high)))

    css = [
        "/* GNU Unifont 18.0.01 (SIL OFL 1.1, or GPL 2+ with the font embedding exception) and Last Resort\n"
        "   High-Efficiency (SIL OFL 1.1). Built by scripts/build-unicode-fonts.py. */\n"
    ]
    for name, span in pieces:
        css.append(face("Unifont", name, span=span))

    # The variants: the standard pieces, then the characters they draw differently, which win where both have one.
    base_drawings = outlines(base_font)
    for key, file in VARIANTS.items():
        variant = TTFont(os.path.join(SOURCE, file))
        drawings = outlines(variant)
        different = [cp for cp, drawing in drawings.items() if base_drawings.get(cp) != drawing]
        family = f"Unifont {key.upper()}"
        for name, span in pieces:
            css.append(face(family, name, span=span))
        if different:
            total += write_subset(os.path.join(SOURCE, file), different, f"unifont-{key}")
            css.append(face(family, f"unifont-{key}", different))
        print(f"{family}: {len(different)} characters drawn differently")

    # ConScript's private-use scripts, over the standard pieces.
    csur_cmap = TTFont(os.path.join(SOURCE, CSUR)).getBestCmap()
    private = [cp for cp in csur_cmap if any(low <= cp <= high for low, high in PUA)]
    total += write_subset(os.path.join(SOURCE, CSUR), private, "unifont-csur")
    for name, span in pieces:
        css.append(face("Unifont CSUR", name, span=span))
    css.append(face("Unifont CSUR", "unifont-csur", private))

    # Last Resort has a glyph for every code point, by block; it's one small file.
    last = TTFont(os.path.join(SOURCE, LAST_RESORT))
    # Its map from every code point to its block's sign is a format 13 table for the Unicode platform, which
    # browsers' font checks drop; a copy for the Windows platform (3, 10) is kept, so planes above the first work.
    compact = next(table for table in last["cmap"].tables if table.format == 13)
    if not any(table.format == 13 and table.platformID == 3 for table in last["cmap"].tables):
        windows = copy.deepcopy(compact)
        windows.platformID, windows.platEncID = 3, 10
        last["cmap"].tables.append(windows)
    last.flavor = "woff2"
    last.save(os.path.join(OUT, "last-resort.woff2"))
    total += os.path.getsize(os.path.join(OUT, "last-resort.woff2"))
    css.append(
        "@font-face {\n"
        '  font-family: "Last Resort";\n'
        f'  src: url("{URL}/last-resort.woff2") format("woff2");\n'
        "  font-display: swap;\n"
        "}\n"
    )

    with open(os.path.join(OUT, "fonts.css"), "w", encoding="utf-8", newline="\n") as handle:
        handle.write("\n".join(css))
    print(f"{len(os.listdir(OUT)) - 1} font files, {total / 1024 / 1024:.1f} MB")
    for file in sorted(os.listdir(OUT)):
        print(f"  {file}: {os.path.getsize(os.path.join(OUT, file)) // 1024} KB")


if __name__ == "__main__":
    main()
