"""
The fonts of the reading pages' font menus (src/lib/fonts/choices.ts) that the site serves itself, from the
originals in assets/fonts: each cut to the scripts it's offered for, as WOFF2 in public/fonts/reader, with a
stylesheet per family that the menu loads only when a reader picks it.

  python scripts/build-reader-fonts.py            build them (or only the families named: … sbl-greek ezra-sil)
  python scripts/build-reader-fonts.py --report   say how much of the reading texts' Roman and Greek each shows
                                                  whole (every letter, every mark placed), which the menus sort by

Left out: the Avestan and Mongolian fonts that put their letters on Latin codepoints (Hoffmann, Hutaosa, Jamaspa,
Mithra, Wistaspa, ave_bl_l4, the avesta.org transcription, CMs), Cretan and Cypro-Minoan (Private Use Area), Mehraban
Book Pahlavi (Book Pahlavi on Arabic codepoints), DejaVu Math TeX Gyre and DejaVu Sans ExtraLight.
"""

import io
import json
import unicodedata
import re
import sys
from collections import Counter
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "assets/fonts"
OUT = ROOT / "public/fonts/reader"

LATIN = "U+0000-02FF,U+0300-036F,U+0370-03FF,U+1AB0-1AFF,U+1D00-1DFF,U+1E00-1EFF,U+1F00-1FFF,U+2000-20CF,U+2100-218F,U+2190-21FF,U+2212,U+25CC,U+2C60-2C7F,U+A720-A7FF,U+AB30-AB6F,U+FB00-FB06"
CUNEIFORM = "U+0020,U+200B-200D,U+25CC,U+12000-1254F"

R, I, B, BI = ("400", "normal"), ("400", "italic"), ("700", "normal"), ("700", "italic")


def four(folder, stem, regular="Regular", italic="Italic", bold="Bold", bold_italic="BoldItalic", ext="woff2"):
    return {R: f"{folder}/{stem}-{regular}.{ext}", I: f"{folder}/{stem}-{italic}.{ext}", B: f"{folder}/{stem}-{bold}.{ext}", BI: f"{folder}/{stem}-{bold_italic}.{ext}"}


def cmu(*names):
    return dict(zip((R, I, B, BI), (f"cm-unicode/cmun{n}.ttf" for n in names)))


# id: (files by weight and style, the characters kept, or None for the whole font)
FAMILIES = {
    "charis": (four("charis", "Charis"), LATIN),
    "gentium": (four("gentium", "Gentium"), LATIN),
    "andika": (four("andika", "Andika"), LATIN),
    "opendyslexic": (four("opendyslexic", "OpenDyslexic", ext="otf"), LATIN),
    "fast-sans": ({R: "fast/Fast_Sans.ttf"}, LATIN),
    "fast-serif": ({R: "fast/Fast_Serif.ttf"}, LATIN),
    "fast-sans-dotted": ({R: "fast/Fast_Sans_Dotted.ttf"}, LATIN),
    "fast-mono": ({R: "fast/Fast_Mono.ttf"}, LATIN),
    "cmu-serif": (cmu("rm", "ti", "bx", "bi"), LATIN),
    "cmu-sans": (cmu("ss", "si", "sx", "so"), LATIN),
    "cmu-concrete": (cmu("orm", "oti", "obx", "obi"), LATIN),
    "cmu-bright": (cmu("bmr", "bmo", "bbx", "bxo"), LATIN),
    "cmu-typewriter": (cmu("tt", "it", "tb", "tx"), LATIN),
    "cmu-typewriter-variable": ({R: "cm-unicode/cmunvt.ttf", I: "cm-unicode/cmunvi.ttf"}, LATIN),
    "cmu-classical": ({R: "cm-unicode/cmunci.ttf"}, LATIN),
    "cmu-upright-italic": ({R: "cm-unicode/cmunui.ttf"}, LATIN),
    "cmu-sans-demi-condensed": ({R: "cm-unicode/cmunssdc.ttf"}, LATIN),
    "dejavu-serif": ({R: "dejavu/ttf/DejaVuSerif.ttf", I: "dejavu/ttf/DejaVuSerif-Italic.ttf", B: "dejavu/ttf/DejaVuSerif-Bold.ttf", BI: "dejavu/ttf/DejaVuSerif-BoldItalic.ttf"}, LATIN),
    "dejavu-serif-condensed": ({R: "dejavu/ttf/DejaVuSerifCondensed.ttf", I: "dejavu/ttf/DejaVuSerifCondensed-Italic.ttf", B: "dejavu/ttf/DejaVuSerifCondensed-Bold.ttf", BI: "dejavu/ttf/DejaVuSerifCondensed-BoldItalic.ttf"}, LATIN),
    "dejavu-sans": ({R: "dejavu/ttf/DejaVuSans.ttf", I: "dejavu/ttf/DejaVuSans-Oblique.ttf", B: "dejavu/ttf/DejaVuSans-Bold.ttf", BI: "dejavu/ttf/DejaVuSans-BoldOblique.ttf"}, LATIN),
    "dejavu-sans-condensed": ({R: "dejavu/ttf/DejaVuSansCondensed.ttf", I: "dejavu/ttf/DejaVuSansCondensed-Oblique.ttf", B: "dejavu/ttf/DejaVuSansCondensed-Bold.ttf", BI: "dejavu/ttf/DejaVuSansCondensed-BoldOblique.ttf"}, LATIN),
    "dejavu-sans-mono": ({R: "dejavu/ttf/DejaVuSansMono.ttf", I: "dejavu/ttf/DejaVuSansMono-Oblique.ttf", B: "dejavu/ttf/DejaVuSansMono-Bold.ttf", BI: "dejavu/ttf/DejaVuSansMono-BoldOblique.ttf"}, LATIN),
    "michelangelus": (four("michelangelus", "Michelangelus", ext="ttf"), LATIN),
    # Greek and the Aegean scripts (Linear A and B, Cypriot), and Old Persian.
    "aegean": ({R: "aegean/Aegean.ttf"}, "U+0020-007F,U+0300-036F,U+0370-03FF,U+1F00-1FFF,U+2000-206F,U+25CC,U+10000-1013F,U+10380-103DF,U+10600-1077F,U+10800-1083F"),
    # Cuneiform.
    "cuneiform-composite": ({R: "CuneiformComposite.ttf"}, CUNEIFORM),
    "cuneiform-na": ({R: "CuneiformNA.ttf"}, CUNEIFORM),
    "assurbanipal": ({R: "assurbanipal.ttf"}, CUNEIFORM),
    "esagil": ({R: "esagil.ttf"}, CUNEIFORM),
    "santakku": ({R: "santakku/Santakku.ttf"}, CUNEIFORM),
    "santakku-m": ({R: "santakku/SantakkuM.ttf"}, CUNEIFORM),
    "ullikummi-a": ({R: "hittype/Fonts/UllikummiA.ttf"}, CUNEIFORM),
    "ullikummi-b": ({R: "hittype/Fonts/UllikummiB.ttf"}, CUNEIFORM),
    "ullikummi-c": ({R: "hittype/Fonts/UllikummiC.ttf"}, CUNEIFORM),
    "sinacherib": ({R: "sinacherib.ttf"}, CUNEIFORM),
    "akkadian": ({R: "akkadian/Akkadian.otf"}, CUNEIFORM),
    "assyrian": ({R: "assyrian/Assyrian.otf"}, CUNEIFORM),
    # Old Persian cuneiform.
    "persepolis": ({R: "persepolis.ttf"}, "U+0020,U+103A0-103DF"),
    "bisitun": ({R: "bisitun.ttf"}, "U+0020,U+103A0-103DF"),
    # Hebrew with its vowels and cantillation, and Greek, after the Biblia Hebraica Stuttgartensia's and the SBL's type.
    "sbl-hebrew": ({R: "SBL_Hbrw.ttf"}, "U+0020-007F,U+00A0,U+0300-036F,U+0591-05F4,U+200C-200F,U+2010-2027,U+25CC,U+FB1D-FB4F"),
    "ezra-sil": ({R: "SILEOT.ttf"}, "U+0020-007F,U+00A0,U+0591-05F4,U+200C-200F,U+25CC,U+FB1D-FB4F"),
    "ezra-sil-sr": ({R: "SILEOTSR.ttf"}, "U+0020-007F,U+00A0,U+0591-05F4,U+200C-200F,U+25CC,U+FB1D-FB4F"),
    # Traced from a calligraphy sheet (scripts/build-calligraphic-hebrew.py): the letters, the points, no cantillation.
    "calligraphic-hebrew": ({R: "calligraphic-hebrew/CalligraphicHebrew.otf"}, "U+0020,U+00A0,U+05B0-05C7,U+05D0-05EA"),
    "sbl-greek": ({R: "SBL_grk.ttf"}, LATIN),
    # Avestan (Avestamanus, a manuscript's hand, with its ligatures; the site's own is Mehraban), Tibetan, Mongolian.
    # (Whole: its manuscript ligatures, in the Private Use Area, would go with a cut.)
    "avestamanus": ({R: "avestamanus/Avestamanus.ttf"}, None),
    "tibetan-machine-uni": ({R: "TibMachUni-1.901b.ttf"}, "U+0020,U+00A0,U+0F00-0FFF,U+200B-200D,U+25CC"),
    "mongolian-writing": ({R: "mnglwritingotf.ttf"}, "U+0020,U+1800-18AF,U+200C-200D,U+202F"),
    "mongolian-baiti": ({R: "monbaiti.woff"}, "U+0020,U+1800-18AF,U+200C-200D,U+202F"),
}


def unicodes(ranges):
    out = []
    for part in ranges.split(","):
        lo, _, hi = part.removeprefix("U+").partition("-")
        out.extend(range(int(lo, 16), int(hi or lo, 16) + 1))
    return out


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    for family, (files, ranges) in FAMILIES.items():
        faces = []
        for (weight, style), name in files.items():
            font = TTFont(FONTS / name)
            if ranges:
                options = subset.Options()
                options.layout_features = ["*"]
                options.name_IDs = ["*"]
                options.notdef_outline = True
                options.flavor = "woff2"
                subsetter = subset.Subsetter(options)
                subsetter.populate(unicodes=unicodes(ranges))
                subsetter.subset(font)
            target = OUT / f"{family}-{weight}{'i' if style == 'italic' else ''}.woff2"
            font.flavor = "woff2"
            font.save(target)
            faces.append(f'@font-face {{ font-family: "pk-{family}"; src: url("/fonts/reader/{target.name}") format("woff2"); font-weight: {weight}; font-style: {style}; font-display: swap; }}')
        (OUT / f"{family}.css").write_text(f"/* Built by scripts/build-reader-fonts.py from assets/fonts. */\n" + "\n".join(faces) + "\n", encoding="utf-8")
        print(f"{family}: {sum((OUT / f'{family}-{w}{"i" if s == "italic" else ""}.woff2').stat().st_size for w, s in files) // 1024} KB")


def clusters(script):
    """The letters with their marks in the reading texts' versions in a script, and how often each comes: only the
    script's own (the Greek and Hebrew words in a Roman translation are left to their own fonts)."""
    found = Counter()
    pattern = re.compile(r"\w[̀-ͯ᪰-᫿᷀-᷿]*")
    for work in (ROOT / "content/shastra").glob("*/work.json"):
        versions = [v["id"] for v in json.loads(work.read_text(encoding="utf-8"))["versions"] if v.get("script") == script]
        if not versions:
            continue
        for chapter in (work.parent / "chapters").glob("*.json"):
            for segment in json.loads(chapter.read_text(encoding="utf-8")).get("segments") or []:
                for version in versions:
                    text = re.sub(r"<[^>]+>", "", segment.get(version) or "")
                    found.update(m.group() for m in pattern.finditer(text) if not m.group().isascii() and belongs(m.group(), script))
    return found


def belongs(cluster, script):
    first = cluster[0]
    if script == "Grek":
        return "GREEK" in unicodedata.name(first, "")
    # Roman: Latin letters, the IPA's, modifier letters (ʾ ʿ), and sub- and superscripts (du₁₁).
    return "LATIN" in unicodedata.name(first, "") or 0x0250 <= ord(first) <= 0x02FF or 0x2070 <= ord(first) <= 0x209F or 0x1D00 <= ord(first) <= 0x1DBF


def report():
    import uharfbuzz as hb

    def whole(path, sample):
        font_file = TTFont(path)
        font_file.flavor = None
        data = io.BytesIO()
        font_file.save(data)
        font = hb.Font(hb.Face(data.getvalue()))
        shown = 0
        for cluster, count in sample.items():
            buffer = hb.Buffer()
            buffer.add_str(cluster)
            buffer.guess_segment_properties()
            hb.shape(font, buffer, {})
            if any(info.codepoint == 0 for info in buffer.glyph_infos):
                continue
            # A mark left where it was drawn: no width of its own, and not moved onto its letter.
            if any(p.x_advance == 0 and p.x_offset == 0 and p.y_offset == 0 for p in buffer.glyph_positions[1:]):
                continue
            shown += count
        return shown / sum(sample.values())

    candidates = {family: OUT / f"{family}-400.woff2" for family, (files, ranges) in FAMILIES.items() if ranges in (LATIN,) or family == "aegean"}
    candidates["newsreader (patched)"] = ROOT / "src/fonts/newsreader-roman.woff2"
    candidates["doulos-sil"] = ROOT / "src/fonts/DoulosSIL-Regular.woff2"
    for script in ("Latn", "Grek"):
        sample = clusters(script)
        print(f"\n{script}: {sum(sample.values())} accented letters, {len(sample)} kinds")
        scores = sorted(((whole(path, sample), family) for family, path in candidates.items()), reverse=True)
        for score, family in scores:
            print(f"  {score * 100:7.3f}%  {family}")


if __name__ == "__main__":
    if "--report" in sys.argv:
        report()
    else:
        # Named families only, if any are named.
        named = [arg for arg in sys.argv[1:] if not arg.startswith("-")]
        if named:
            FAMILIES = {family: FAMILIES[family] for family in named}
        build()
