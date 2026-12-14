"""
A Hebrew font traced from a calligraphy sheet: "Hebrew Calligraphy", Graphic Arts, Reed College, 1964, after Maury
Nemoy and Henri Friedlaender (assets/fonts/calligraphic-hebrew/LFA_Reynolds_015_001.jpg). The sheet writes the 22
letters and the five final forms between ruled lines, with the dagesh (in bet, kaf, pe, tav) and the shin and sin dots.

  python scripts/build-calligraphic-hebrew.py     writes assets/fonts/calligraphic-hebrew/CalligraphicHebrew.otf
  python scripts/build-reader-fonts.py calligraphic-hebrew     then cuts it for the reader's font menu

Each letter is the sheet's ink between and around its row's lines (the lines themselves taken out where no stroke
crosses them), traced with potrace at four times the scan's size. Letters stand on the baseline, the space between the
lines 540 units. The dagesh and the shin and sin dots are the sheet's own, set as marks where the sheet puts them; in
the letters the sheet writes without a dagesh, the dagesh goes at the point nearest the letter's middle with room for
it (in the shin, between its right and middle arms), smaller where there's none (alef, qof); the vowel points, which the sheet doesn't write, are made of its dagesh at a smaller size (the dots) and of strokes as broad
as its pen's horizontals (patah, qamats), set by anchors (mark feature). The cantillation marks it hasn't: a reader's
browser takes a letter that bears one from the next font.
"""

import subprocess
import tempfile
from pathlib import Path

import cv2
import numpy as np
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path

ROOT = Path(__file__).resolve().parent.parent
FOLDER = ROOT / "assets/fonts/calligraphic-hebrew"
SHEET = FOLDER / "LFA_Reynolds_015_001.jpg"
OUT = FOLDER / "CalligraphicHebrew.otf"

# The ruled lines, top and bottom of each (pixel rows of the scan), and the rows of letters they bound.
LINES = [(338, 341), (493, 495), (813, 815), (968, 971), (1284, 1286), (1437, 1439), (1752, 1754), (1907, 1908), (2227, 2229), (2382, 2385)]
ROWS = [(LINES[i][1], LINES[i + 1][0]) for i in range(0, len(LINES), 2)]
# Each row's letters right to left, as the sheet writes them; None for a dotted form, whose dot alone is taken.
LETTERS = [
    ["alef", "bet-dagesh", "bet", "gimel", "dalet", "he", "vav"],
    ["zayin", "het", "tet", "yod", "kaf-dagesh", "kaf", "finalkaf"],
    ["lamed", "mem", "finalmem", "nun", "finalnun", "samekh", "ayin"],
    ["pe-dagesh", "pe", "finalpe", "tsadi", "finaltsadi", "qof", "resh"],
    ["shin", "sin", "tav-dagesh", "tav"],
]
CODES = {
    "alef": 0x05D0, "bet": 0x05D1, "gimel": 0x05D2, "dalet": 0x05D3, "he": 0x05D4, "vav": 0x05D5, "zayin": 0x05D6,
    "het": 0x05D7, "tet": 0x05D8, "yod": 0x05D9, "finalkaf": 0x05DA, "kaf": 0x05DB, "lamed": 0x05DC, "finalmem": 0x05DD,
    "mem": 0x05DE, "finalnun": 0x05DF, "nun": 0x05E0, "samekh": 0x05E1, "ayin": 0x05E2, "finalpe": 0x05E3, "pe": 0x05E4,
    "finaltsadi": 0x05E5, "tsadi": 0x05E6, "qof": 0x05E7, "resh": 0x05E8, "shin": 0x05E9, "tav": 0x05EA,
}

BODY = 540  # units between the lines
SIDE = 40  # side bearing, each side
UP = 4  # tracing scale
GAP = 150  # from the lowest ink above a vowel under the letter down to the vowel's top
SMALL = 0.62  # the dagesh in a letter with no room for the sheet's


def page():
    gray = cv2.imread(str(SHEET), cv2.IMREAD_GRAYSCALE)
    _, ink = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    clean = ink.copy()
    # A ruled line goes where no stroke runs through it. Over the line and its grey edges, a pixel is kept only where
    # it's part of a stroke coming in from above or below: ink in an unbroken run from just outside the band to it.
    for a, b in LINES:
        top, bottom = a - 4, b + 4
        band = ink[top : bottom + 1] > 0
        down = np.logical_and.accumulate(np.vstack([ink[top - 1] > 0, band]), axis=0)[1:]
        up = np.logical_and.accumulate(np.vstack([ink[bottom + 1] > 0, band[::-1]]), axis=0)[1:][::-1]
        clean[top : bottom + 1] = np.where(down | up, ink[top : bottom + 1], 0)
    return gray, clean


def pieces(clean):
    """Each row's letters (their ink's pieces) and dots, right to left."""
    n, labels, stats, _ = cv2.connectedComponentsWithStats(clean, 8)
    rows = []
    for (top, base), names in zip(ROWS, LETTERS):
        found = [i for i in range(1, n) if stats[i][4] >= 300 and stats[i][1] + stats[i][3] >= top - 130 and stats[i][1] <= base + 5 and stats[i][0] > 900 - (top < 2000) * 900]
        dot = lambda i: stats[i][2] < 75 and stats[i][3] < 75
        # The letters: the largest pieces that aren't dots, each with the pieces lying within its width (the he's
        # left leg, the qof's, its dots); a piece standing on its own is a letter of its own.
        letters = []
        for i in sorted((i for i in found if not dot(i)), key=lambda i: -stats[i][4]):
            centre = stats[i][0] + stats[i][2] / 2
            owner = next((group for group in letters if stats[group[0]][0] <= centre <= stats[group[0]][0] + stats[group[0]][2]), None)
            if owner is not None:
                owner.append(i)
            else:
                letters.append([i])
        letters.sort(key=lambda group: -stats[group[0]][0])
        assert len(letters) == len(names), (names, len(letters))
        row = []
        for group in letters:
            x, w = stats[group[0]][0], stats[group[0]][2]
            dots = [j for j in found if dot(j) and x <= stats[j][0] + stats[j][2] / 2 <= x + w]
            row.append({"ink": group, "dots": dots})
        rows.append((top, base, dict(zip(names, row))))
    return labels, stats, rows


def trace(mask):
    """The outline of a mask (white on black) as a recording pen, in the mask's pixels, y up from its bottom."""
    big = cv2.resize(mask, None, fx=UP, fy=UP, interpolation=cv2.INTER_CUBIC)
    big = cv2.GaussianBlur(big, (0, 0), UP * 0.6)
    _, big = cv2.threshold(big, 127, 255, cv2.THRESH_BINARY)
    with tempfile.TemporaryDirectory() as folder:
        bmp, svg = Path(folder) / "in.bmp", Path(folder) / "out.svg"
        cv2.imwrite(str(bmp), 255 - big)
        subprocess.run(["potrace", str(bmp), "-b", "svg", "--flat", "-t", "40", "-a", "1.0", "-O", "0.6", "-o", str(svg)], check=True)
        text = svg.read_text()
    pen = RecordingPen()
    for d in __import__("re").findall(r'\sd="([^"]+)"', text):
        # potrace's coordinates are tenths of its pixels, y up from the bottom.
        parse_path(d, TransformPen(pen, (0.1 / UP, 0, 0, 0.1 / UP, 0, 0)))
    return pen


def main():
    gray, clean = page()
    labels, stats, rows = pieces(clean)
    glyphs, widths, anchors = {}, {}, {}

    def outline(ids, base, scale, left):
        """The traced pieces, placed: x from the ink's left edge plus the side bearing, y from the row's baseline."""
        xs = [stats[i][0] for i in ids]
        ys = [stats[i][1] for i in ids]
        x0, y0 = min(xs) - 4, min(ys) - 4
        x1 = max(stats[i][0] + stats[i][2] for i in ids) + 4
        y1 = max(stats[i][1] + stats[i][3] for i in ids) + 4
        mask = np.isin(labels[y0:y1, x0:x1], ids).astype(np.uint8) * 255
        pen = trace(mask)
        # pixel (px, py up from the crop's bottom) -> font units
        return pen, lambda px, py: ((x0 + px - left) * scale, (base - (y1 - py)) * scale), (x0, y0, x1, y1)

    def draw(pen, place):
        out = RecordingPen()
        for op, args in pen.value:
            out.value.append((op, tuple(place(*p) for p in args)))
        return out

    marks, open_space = {}, {}
    for top, base, letters in rows:
        scale = BODY / (base - top)
        for name, found in letters.items():
            if name.endswith("-dagesh"):
                letter = name.removesuffix("-dagesh")
                left = min(stats[i][0] for i in found["ink"])
                cx = stats[found["dots"][0]][0] + stats[found["dots"][0]][2] / 2
                cy = stats[found["dots"][0]][1] + stats[found["dots"][0]][3] / 2
                anchors.setdefault(letter, {})["dagesh"] = (SIDE + (cx - left) * scale, (base - cy) * scale)
                if "dagesh" not in marks:
                    i = found["dots"][0]
                    pen, place, _ = outline([i], base, scale, stats[i][0] + stats[i][2] / 2)
                    marks["dagesh"] = draw(pen, lambda px, py, place=place, c=(base - cy) * scale: (place(px, py)[0], place(px, py)[1] - c))
                continue
            left = min(stats[i][0] for i in found["ink"])
            right = max(stats[i][0] + stats[i][2] for i in found["ink"])
            pen, place, _ = outline(found["ink"], base, scale, left)
            glyph = name if name != "sin" else None
            if glyph:
                glyphs[glyph] = draw(pen, lambda px, py, place=place: (place(px, py)[0] + SIDE, place(px, py)[1]))
                widths[glyph] = round((right - left) * scale + 2 * SIDE)
                # The room for a dagesh, where the sheet shows none: each point's distance from the letter's ink and
                # outer edges, within the letter and reaching a little past its left edge (beside a narrow letter's stem).
                reach = 30
                ink_mask = np.isin(labels[top:base, left - reach : right], found["ink"])
                free = np.pad(~ink_mask, 1, constant_values=False).astype(np.uint8)
                distance = cv2.distanceTransform(free, cv2.DIST_L2, 5)[1:-1, 1:-1] * scale
                inside = distance.copy()
                inside[:, :reach] = 0
                # The shin's goes between its right arm and its middle one: the arms are the runs of ink a third of the
                # way down, and only the columns between the last two are searched.
                if glyph == "shin":
                    row = np.flatnonzero(np.diff(np.r_[0, ink_mask[(base - top) // 3].astype(np.int8), 0]))
                    runs = [(a, b) for a, b in zip(row[::2], row[1::2]) if b - a >= 4]
                    assert len(runs) == 3, runs
                    inside[:, : runs[1][1]] = 0
                    inside[:, runs[2][0] :] = 0
                open_space[glyph] = (inside, distance, reach, scale, top, base)
            # The shin's dot over its right arm, the sin's over its left: each placed on the shin as the sheet places it.
            for i in found["dots"] if name in ("shin", "sin") else []:
                mark = "shindot" if name == "shin" else "sindot"
                cx, cy = stats[i][0] + stats[i][2] / 2, stats[i][1] + stats[i][3] / 2
                at = cx - left if name == "shin" else cx - left
                anchors.setdefault("shin", {})[mark] = (SIDE + at * scale, (base - cy) * scale)
                dot, dot_place, _ = outline([i], base, scale, cx)
                marks[mark] = draw(dot, lambda px, py, p=dot_place, c=(base - cy) * scale: (p(px, py)[0], p(px, py)[1] - c))

    # A dagesh where the sheet shows none: the point nearest the letter's middle with room for the sheet's dot inside it;
    # where there's none (zayin, yod, qof), a smaller dot, inside if it fits, else where there's most room, beside the stem.
    corner = max(abs(v) for _, args in marks["dagesh"].value for p in args for v in p)
    small_letters = []

    def dagesh_place(name):
        inside, distance, reach, scale, top, base = open_space[name]
        middle = np.array([(inside.shape[1] + reach) / 2, (base - top) * 0.5])
        for room, area, small in ((corner + 15, inside, False), (corner * SMALL + 12, inside, True), (0, distance, True)):
            ys, xs = np.nonzero(area >= room) if room else np.unravel_index([np.argmax(area)], area.shape)
            if len(xs):
                k = np.argmin((xs - middle[0]) ** 2 + (ys - middle[1]) ** 2)
                if small:
                    small_letters.append(name)
                return (SIDE + (xs[k] - reach) * scale, (base - (top + ys[k])) * scale)

    # Where the other marks go on each letter: below its middle, above it, the holam at its top left.
    for name, pen in glyphs.items():
        xs = [p[0] for _, args in pen.value for p in args]
        middle = (min(xs) + max(xs)) / 2
        a = anchors.setdefault(name, {})
        # Under the letter's middle, clear of its ink there: a pen stroke dips a little below the line. Qof's leg goes
        # far below, so its vowel moves right, under the bowl beside the leg.
        if name == "qof":
            leg = max(p[0] for _, args in pen.value for p in args if p[1] < -60)
            middle = (leg + max(xs)) / 2 + 10
        under = [p[1] for _, args in pen.value for p in args if abs(p[0] - middle) <= 160]
        a["below"] = (middle, min(0, *under) - GAP)
        a["above"] = (middle, BODY + 45)
        a["holam"] = (min(xs), BODY + 45)
        if "dagesh" not in a:
            a["dagesh"] = dagesh_place(name)
    # In the final kaf the vowel stands inside; beside a vav, the dagesh (shuruq) to its left.
    xs = [p[0] for _, args in glyphs["finalkaf"].value for p in args]
    anchors["finalkaf"]["below"] = ((min(xs) + max(xs)) / 2 + 20, BODY * 0.55)
    anchors["vav"]["dagesh"] = (-30, BODY / 2)

    # The vowel points: the dagesh at a smaller size for the dots, a pen-broad stroke for the bars.
    def dot(x, y, size=0.45):
        return [(op, tuple((px * size + x, py * size + y) for px, py in args)) for op, args in marks["dagesh"].value]

    def bar(x, y, w=300, h=62, slant=18):
        # A broad pen's stroke: its top no higher than y, its ends cut at the pen's angle.
        return [("moveTo", ((x - w / 2, y),)), ("lineTo", ((x + w / 2, y - slant),)), ("lineTo", ((x + w / 2, y - slant - h),)), ("lineTo", ((x - w / 2, y - h),)), ("closePath", ())]

    def stem(x, y, w=44, h=110):
        return [("moveTo", ((x - w / 2, y),)), ("lineTo", ((x + w / 2, y),)), ("lineTo", ((x + w / 2 - 8, y - h),)), ("lineTo", ((x - w / 2 - 8, y - h),)), ("closePath", ())]

    d = 50  # half a vowel dot
    sheva = dot(0, -d) + dot(0, -3.2 * d)
    segol = dot(-1.7 * d, -d) + dot(1.7 * d, -d) + dot(0, -3.2 * d)
    patah = bar(0, 0)
    qamats = bar(0, 0) + stem(0, -60)
    below = {
        0x05B0: ("sheva", sheva),
        0x05B1: ("hatafsegol", [(op, tuple((x + 2 * d, y) for x, y in args)) for op, args in segol] + [(op, tuple((x - 3.2 * d, y) for x, y in args)) for op, args in sheva]),
        0x05B2: ("hatafpatah", [(op, tuple((x * 0.7 + 1.5 * d, y) for x, y in args)) for op, args in patah] + [(op, tuple((x - 3.4 * d, y) for x, y in args)) for op, args in sheva]),
        0x05B3: ("hatafqamats", [(op, tuple((x * 0.7 + 1.5 * d, y) for x, y in args)) for op, args in qamats] + [(op, tuple((x - 3.4 * d, y) for x, y in args)) for op, args in sheva]),
        0x05B4: ("hiriq", dot(0, -d)),
        0x05B5: ("tsere", dot(-1.7 * d, -d) + dot(1.7 * d, -d)),
        0x05B6: ("segol", segol),
        0x05B7: ("patah", patah),
        0x05B8: ("qamats", qamats),
        0x05BB: ("qubuts", dot(-2.2 * d, -d) + dot(0, -2.5 * d) + dot(2.2 * d, -4 * d)),
        0x05BD: ("meteg", stem(0, 0, 36, 120)),
        0x05C5: ("lowerdot", dot(0, -d)),
        0x05C7: ("qamatsqatan", qamats),
    }
    above = {
        0x05BF: ("rafe", bar(0, 62, 260, 50, 14)),
        0x05C4: ("upperdot", dot(0, d)),
    }
    mark_pens = {"dagesh": marks["dagesh"].value, "dageshsmall": dot(0, 0, SMALL), "shindot": marks["shindot"].value, "sindot": marks["sindot"].value}
    mark_codes = {"dagesh": 0x05BC, "shindot": 0x05C1, "sindot": 0x05C2}
    for code, (name, value) in {**below, **above}.items():
        mark_pens[name], mark_codes[name] = value, code
    mark_pens["holam"], mark_codes["holam"] = dot(0, d), 0x05B9
    mark_pens["holamhaser"], mark_codes["holamhaser"] = dot(0, d), 0x05BA

    # Spacing signs: maqaf (a high stroke), paseq (a rule), sof pasuq (two dots, one over the other).
    spacing = {
        "maqaf": (0x05BE, bar(170, BODY - 20, 260, 62, 14), 340),
        "paseq": (0x05C0, stem(90, BODY, 40, BODY), 180),
        "sofpasuq": (0x05C3, dot(130, BODY * 0.55) + dot(130, BODY * 0.15), 260),
    }

    order = [".notdef", "space", "nbspace"] + list(glyphs) + list(spacing) + list(mark_pens)
    cmap = {0x20: "space", 0xA0: "nbspace", **{CODES[n]: n for n in glyphs}, **{c: n for n, (c, _, _) in spacing.items()}, **{mark_codes[n]: n for n in mark_pens if n in mark_codes}}
    fb = FontBuilder(1000, isTTF=False)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(cmap)
    charstrings, metrics = {}, {}

    def charstring(value, width):
        pen, recording = T2CharStringPen(width, None), RecordingPen()
        recording.value = list(value)
        recording.replay(pen)
        return pen.getCharString()

    charstrings[".notdef"] = charstring([], 500)
    metrics[".notdef"] = (500, 0)
    for name in ("space", "nbspace"):
        charstrings[name] = charstring([], 280)
        metrics[name] = (280, 0)
    for name, pen in glyphs.items():
        charstrings[name] = charstring(pen.value, widths[name])
        metrics[name] = (widths[name], SIDE)
    for name, (_, value, width) in spacing.items():
        charstrings[name] = charstring(value, width)
        metrics[name] = (width, 0)
    for name, value in mark_pens.items():
        charstrings[name] = charstring(value, 0)
        metrics[name] = (0, 0)
    fb.setupCFF("CalligraphicHebrew-Regular", {"FullName": "Calligraphic Hebrew"}, charstrings, {})
    # Each glyph's left side bearing is its outline's left edge, as CFF fonts want it.
    charset = fb.font["CFF "].cff.topDictIndex[0].CharStrings
    lsbs = {}
    for name in order:
        bounds = BoundsPen(charset)
        charset[name].draw(bounds)
        lsbs[name] = round(bounds.bounds[0]) if bounds.bounds else 0
    fb.setupHorizontalMetrics({name: (w, lsbs[name]) for name, (w, _) in metrics.items()})
    fb.setupHorizontalHeader(ascent=1000, descent=-360)
    fb.setupNameTable({"familyName": "Calligraphic Hebrew", "styleName": "Regular", "version": "Version 1.000",
                       "copyright": "Traced from Hebrew Calligraphy, Graphic Arts, Reed College, 1964, after Maury Nemoy and Henri Friedlaender"})
    fb.setupOS2(sTypoAscender=1000, sTypoDescender=-360, usWinAscent=1050, usWinDescent=400, sxHeight=BODY, sCapHeight=BODY)
    fb.setupPost()

    # The marks, each by its anchor: under, over, the holam, the dagesh, the shin's and sin's dots.
    kinds = {"below": [n for _, (n, _) in below.items()], "above": [n for _, (n, _) in above.items()], "holam": ["holam", "holamhaser"],
             "dagesh": ["dagesh", "dageshsmall"], "shindot": ["shindot"], "sindot": ["sindot"]}
    # The smaller dagesh in the letters with no room for the sheet's, the vowels between them passed over.
    fea = [f"@SMALLDAGESH = [{' '.join(small_letters)}];",
           "feature ccmp {", "  lookup smalldagesh {", "    lookupflag UseMarkFilteringSet [dagesh];",
           "    sub @SMALLDAGESH dagesh' by dageshsmall;", "  } smalldagesh;", "} ccmp;"]
    for kind, names in kinds.items():
        for name in names:
            fea.append(f"markClass {name} <anchor 0 0> @{kind.upper()};")
    fea.append("feature mark {")
    for kind in kinds:
        fea.append(f"  lookup {kind} {{")
        for base, a in anchors.items():
            if kind in a:
                x, y = a[kind]
                fea.append(f"    pos base {base} <anchor {round(x)} {round(y)}> mark @{kind.upper()};")
        fea.append(f"  }} {kind};")
    fea.append("} mark;")
    fea.append(f"table GDEF {{ GlyphClassDef [{' '.join(glyphs)} {' '.join(spacing)}], , [{' '.join(mark_pens)}], ; }} GDEF;")
    addOpenTypeFeaturesFromString(fb.font, "languagesystem DFLT dflt;\nlanguagesystem hebr dflt;\n" + "\n".join(fea))
    fb.save(OUT)
    print(f"{OUT.relative_to(ROOT)}: {len(glyphs)} letters, {len(mark_pens)} marks, {OUT.stat().st_size // 1024} KB; the smaller dagesh in {', '.join(small_letters)}")


if __name__ == "__main__":
    main()
