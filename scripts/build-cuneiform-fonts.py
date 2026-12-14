"""Builds src/fonts/cuneiform-hand-*.woff2: the cuneiform fonts of the hands Gilgameš, Enūma eliš and the
Mesopotamian wisdom texts are shown in, cut to their signs.

    python scripts/build-cuneiform-fonts.py

Run after `npm run shastra` has built the cuneiform works (content/shastra/gilgamesh-*, bilgames, enuma-elish,
babylonian-theodicy, dialogue-of-pessimism, man-and-his-god). Needs fontTools
with brotli (pip install fonttools brotli). The fonts, from assets/fonts:

    na   Assurbanipal (Sylvie Vanséveren), the Neo-Assyrian hand of Ashurbanipal's library
    nb   Esagil, the Neo-Babylonian hand
    ob   Santakku (Sylvie Vanséveren), the Old Babylonian cursive hand
    obm  SantakkuM (Sylvie Vanséveren), the Old Babylonian monumental hand, for the Sumerian poems
    hit  Ullikummi A (Sylvie Vanséveren, from hittype), the Hittite hand of Ḫattuša

Each keeps only the signs the works use, which it has; Cuneiform OB (src/fonts/cuneiform-ob.woff2, the script's own
font) fills in any it lacks. The keys are those of HANDS in src/lib/fonts/onDemand.ts.

It also writes the Unicode section's Cuneify fonts, public/fonts/cuneiform/<hand>.woff2: each hand's every
cuneiform sign, loaded only when a reader picks it, and public/unicode/cuneiform/hands.json, the signs each has
(Cuneiform OB's too, as "site"), so the page can say which it draws in another font.
"""

import glob
import os

from fontTools import subset
from fontTools.ttLib import TTFont

FONTS = {
    "na": "assets/fonts/assurbanipal.ttf",
    "nb": "assets/fonts/esagil.ttf",
    "ob": "assets/fonts/santakku/Santakku.ttf",
    "obm": "assets/fonts/santakku/SantakkuM.ttf",
    "hit": "assets/fonts/hittype/Fonts/UllikummiA.ttf",
}
WORKS = ["gilgamesh-sb", "gilgamesh-ob", "gilgamesh-mb", "gilgamesh-na", "bilgames", "enuma-elish", "babylonian-theodicy", "dialogue-of-pessimism", "man-and-his-god"]


def signs():
    """Every cuneiform sign in the works' texts and titles."""
    found = set()
    for work in WORKS:
        for path in glob.glob(f"content/shastra/{work}/**/*.json", recursive=True):
            with open(path, encoding="utf8") as file:
                text = file.read()
            found.update(ord(c) for c in text if 0x12000 <= ord(c) <= 0x1254F)
    return found


def main():
    used = signs()
    if not used:
        raise SystemExit("No cuneiform found: build the Gilgameš works first.")
    for key, source in FONTS.items():
        font = TTFont(source)
        keep = sorted(used & set(font.getBestCmap()))
        options = subset.Options()
        options.flavor = "woff2"
        options.layout_features = ["*"]
        options.name_IDs = ["*"]
        options.notdef_outline = True
        subsetter = subset.Subsetter(options)
        subsetter.populate(unicodes=keep)
        subsetter.subset(font)
        out = f"src/fonts/cuneiform-hand-{key}.woff2"
        font.flavor = "woff2"
        font.save(out)
        print(f"{out}: {len(keep)} of {len(used)} signs, {os.path.getsize(out) // 1024} KB")


def tool_fonts():
    """Each hand's whole cuneiform, for the Cuneify page, and which signs each font has."""
    import json

    block = range(0x12000, 0x12550)
    os.makedirs("public/fonts/cuneiform", exist_ok=True)
    coverage = {}
    for key, source in {**FONTS, "site": "assets/fonts/CuneiformOB.ttf"}.items():
        font = TTFont(source)
        keep = sorted(c for c in font.getBestCmap() if c in block)
        ranges = []
        for cp in keep:
            if ranges and ranges[-1][1] == cp - 1:
                ranges[-1][1] = cp
            else:
                ranges.append([cp, cp])
        coverage[key] = ranges
        if key == "site":
            continue
        options = subset.Options()
        options.flavor = "woff2"
        options.layout_features = ["*"]
        options.name_IDs = ["*"]
        options.notdef_outline = True
        subsetter = subset.Subsetter(options)
        subsetter.populate(unicodes=keep)
        subsetter.subset(font)
        out = f"public/fonts/cuneiform/{key}.woff2"
        font.flavor = "woff2"
        font.save(out)
        print(f"{out}: {len(keep)} signs, {os.path.getsize(out) // 1024} KB")
    with open("public/unicode/cuneiform/hands.json", "w", encoding="utf8") as file:
        json.dump(coverage, file, separators=(",", ":"))


main()
tool_fonts()
