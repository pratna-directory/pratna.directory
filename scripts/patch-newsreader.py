"""
Newsreader, the site's Roman type, with what the reading texts need and Newsreader lacks: the letters with a dot or
a line below (IAST ḥ ṃ ṇ ṭ, Semitic ḍ ṣ ẓ ḏ ṯ, Sumerian ḫ ĝ), every other letter of Latin Extended Additional it
can build from its own parts, the tilde below (Avestan t̰), the ring below (Indo-European r̥ n̥), the inverted breve
below (o̯), the candrabindu (o̐), two accents over one letter (Indo-European ḗ ṓ), the overline, subscript figures and ₓ (Sumerian du₁₁, ŋ₂ₓ), ⁺, superscript small letters (Avestan xᵛ), ɱ, the
half rings ʾ ʿ, ʻ ˊ ˋ; and anchors for a further mark on its accented letters (ā̊, š́, ŋ́, ą̇, ə̄), and a ccmp
feature that takes each new letter apart, so its marks sit by Newsreader's own anchors at every weight.

The optical-size axis is pinned at its default, as Google Fonts serves it, so the site looks as it did. The weight
axis stays.

  python scripts/patch-newsreader.py

Reads assets/fonts/newsreader/Newsreader[opsz,wght].ttf and its italic (Newsreader by Production Type, from
github.com/google/fonts, ofl/newsreader), writes src/fonts/newsreader-roman.woff2 and newsreader-italic.woff2.
"""

import math
import sys
import unicodedata
from pathlib import Path

from fontTools.otlLib import builder as otl
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import otTables as ot
from fontTools.ttLib.tables import ttProgram
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphComponent, GlyphCoordinates
from fontTools.ttLib.tables.TupleVariation import TupleVariation
from fontTools.varLib import instancer
from fontTools.varLib.hvar import add_HVAR

ROOT = Path(__file__).resolve().parent.parent
SOURCES = {
    "roman": ROOT / "assets/fonts/newsreader/Newsreader[opsz,wght].ttf",
    "italic": ROOT / "assets/fonts/newsreader/Newsreader-Italic[opsz,wght].ttf",
}
TOP, CAP_TOP, BOTTOM = 0, 5, 4  # the mark classes of Newsreader's mark lookup: above, above a capital, below
SUB_SCALE = 0.6  # subscript figures, as a share of the full ones
SUB_WEIGHT = 560  # drawn from this weight, so that scaled down they're as dark as the text around them
SUB_DROP = -250  # how far below the baseline they're set (the em is 2000)


def patch(source: Path, target: Path) -> None:
    font = instancer.instantiateVariableFont(TTFont(source), {"opsz": None})
    heavy = instancer.instantiateVariableFont(TTFont(source), {"opsz": None, "wght": SUB_WEIGHT})
    glyf, hmtx, gvar = font["glyf"], font["hmtx"], font["gvar"]
    cmap = font.getBestCmap()
    gdef = font["GDEF"].table
    classes = gdef.GlyphClassDef.classDefs
    axes = [axis.axisTag for axis in font["fvar"].axes]

    # Newsreader's mark-to-base lookup, read into plain dictionaries and rebuilt at the end.
    gpos = font["GPOS"].table
    mark_lookup = next(gpos.LookupList.Lookup[i] for f in gpos.FeatureList.FeatureRecord if f.FeatureTag == "mark" for i in f.Feature.LookupListIndex)
    wrapped = mark_lookup.LookupType == 9
    sub = mark_lookup.SubTable[0].ExtSubTable if wrapped else mark_lookup.SubTable[0]
    marks = {g: (sub.MarkArray.MarkRecord[k].Class, sub.MarkArray.MarkRecord[k].MarkAnchor) for k, g in enumerate(sub.MarkCoverage.glyphs)}
    bases = {g: {c: a for c, a in enumerate(sub.BaseArray.BaseRecord[k].BaseAnchor) if a} for k, g in enumerate(sub.BaseCoverage.glyphs)}

    def bounds(name):
        glyph = glyf[name]
        glyph.recalcBounds(glyf)
        return (glyph.xMin, glyph.yMin, glyph.xMax, glyph.yMax) if glyph.numberOfContours else (0, 0, 0, 0)

    def full_deltas(name):
        """A glyph's variations with every point's delta given, none left to be inferred."""
        coords, controls = glyf._getCoordinatesAndControls(name, hmtx.metrics)
        variations = []
        for variation in gvar.variations.get(name, []):
            variation = TupleVariation(dict(variation.axes), list(variation.coordinates))
            if None in variation.coordinates:
                variation.calcInferredDeltas(coords, controls.endPts)
            variations.append(variation)
        return variations

    def add(name, glyph, kind, deltas=None):
        glyf[name] = glyph
        box = bounds(name)
        hmtx.metrics[name] = (hmtx.metrics.get(name, (0, 0))[0], box[0])
        classes[name] = kind
        if deltas:
            gvar.variations[name] = deltas

    def composite(parts, advance):
        glyph = Glyph()
        glyph.numberOfContours = -1
        glyph.components = []
        for name, x, y, scale in parts:
            component = GlyphComponent()
            component.glyphName, component.x, component.y = name, round(x), round(y)
            component.flags = 0x4
            if scale:
                component.transform = [[scale, 0], [0, scale]]
            glyph.components.append(component)
        glyph.components[0].flags |= 0x200 if not parts[0][3] else 0  # the first part's metrics are the glyph's
        return glyph, advance

    def composite_deltas(parts, phantom_of, share=1.0):
        """The variations of a composite: its marks move with the base's width; its width as the base's does."""
        out = []
        width = hmtx[phantom_of][0] or 1
        for variation in full_deltas(phantom_of):
            right = variation.coordinates[-3][0] * share
            offsets = [(0, 0)] + [(round(variation.coordinates[-3][0] * (x / width)), 0) for _, x, _, _ in parts[1:]]
            phantom = [(0, 0), (round(right), 0), (0, 0), (0, 0)]
            out.append(TupleVariation(dict(variation.axes), offsets + phantom))
        return out

    def put(name, codepoint, glyph_advance, kind, deltas=None):
        glyph, advance = glyph_advance
        hmtx.metrics[name] = (advance, 0)
        add(name, glyph, kind, deltas)
        if codepoint is not None:
            for table in font["cmap"].tables:
                if table.isUnicode() and (codepoint < 0x10000 or table.format in (12, 13)):
                    table.cmap[codepoint] = name
            cmap[codepoint] = name

    # The tilde below (U+0330): the tilde above, lowered to where the dot below sits.
    tilde, dot = bounds("tildecomb"), bounds("dotbelowcomb")
    put("uni0330", 0x0330, composite([("tildecomb", 0, dot[3] - tilde[3], None)], 0), 3)
    marks["uni0330"] = (BOTTOM, marks["dotbelowcomb"][1])
    # The ring below (U+0325) and the inverted breve below (U+032F): the ring and the inverted breve above, lowered the
    # same way, and centred on the dot below.
    for codepoint, above in ((0x0325, "uni030A"), (0x032F, "uni0311")):
        shape = bounds(above)
        dx = (dot[0] + dot[2]) / 2 - (shape[0] + shape[2]) / 2
        put(f"uni{codepoint:04X}", codepoint, composite([(above, dx, dot[3] - shape[3], None)], 0), 3)
        marks[f"uni{codepoint:04X}"] = (BOTTOM, marks["dotbelowcomb"][1])
    # The candrabindu (U+0310): the breve with the dot above over it.
    breve, dot_above = bounds("uni0306"), bounds("uni0307")
    put("uni0310", 0x0310, composite([("uni0306", 0, 0, None), ("uni0307", (breve[0] + breve[2]) / 2 - (dot_above[0] + dot_above[2]) / 2, breve[3] + 40 - dot_above[1], None)], 0), 3)
    marks["uni0310"] = marks["uni0306"]
    # The overline (U+0305): the macron, a little higher.
    put("uni0305", 0x0305, composite([("uni0304", 0, 40, None)], 0), 3)
    marks["uni0305"] = marks["uni0304"]

    def anchor_for(base, cls):
        return bases.get(base, {}).get(cls)

    def place(base, mark):
        """Where a mark goes on a base, and which form of it: (glyph, class, x, y), or None if it has no anchor."""
        cls, mark_anchor = marks[mark]
        if cls == TOP and not anchor_for(base, TOP) and anchor_for(base, CAP_TOP) and f"{mark}.case" in marks:
            mark = f"{mark}.case"
            cls, mark_anchor = marks[mark]
        base_anchor = anchor_for(base, cls)
        if not base_anchor:
            return None
        return mark, cls, base_anchor.XCoordinate - mark_anchor.XCoordinate, base_anchor.YCoordinate - mark_anchor.YCoordinate

    # Every letter of Latin Extended Additional and its neighbours that Newsreader can build from a letter and up to
    # one mark above and one below, which it lacks.
    decompose = {}
    for codepoint in list(range(0x00C0, 0x0250)) + list(range(0x1E00, 0x1F00)):
        if codepoint in cmap:
            continue
        parts = unicodedata.normalize("NFD", chr(codepoint))
        base = cmap.get(ord(parts[0]))
        if len(parts) < 2 or not base or any(ord(m) not in cmap or cmap[ord(m)] not in marks for m in parts[1:]):
            continue
        placed = [place(base, cmap[ord(m)]) for m in parts[1:]]
        if None in placed or len({p[1] for p in placed}) < len(placed):
            continue  # a mark without an anchor here, or two on the same side
        layout = [(base, 0, 0, None)] + [(p[0], p[2], p[3], None) for p in placed]
        name = f"uni{codepoint:04X}"
        put(name, codepoint, composite(layout, hmtx[base][0]), 1, composite_deltas(layout, base))
        decompose[name] = [base] + [p[0] for p in placed]
        bases[name] = dict(bases[base])

    # A further mark on the accented letters Newsreader composes from a letter and a mark (ā, š, ą): the letter's
    # anchors, with the one on the accented side raised above the accent.
    stack_gap = 60
    for name in list(glyf.keys()):
        glyph = glyf[name]
        if name in bases or not glyph.isComposite() or len(glyph.components) != 2:
            continue
        base, accent = glyph.components[0].glyphName, glyph.components[1].glyphName
        if base not in bases or accent not in marks:
            continue
        accent_class = marks[accent][0]
        anchors = dict(bases[base])
        if accent_class in (TOP, CAP_TOP):
            top = bounds(accent)[3] + glyph.components[1].y
            for cls in (TOP, CAP_TOP):
                if cls in anchors:
                    raised = ot.Anchor()
                    raised.Format = 1
                    raised.XCoordinate = anchors[cls].XCoordinate
                    raised.YCoordinate = top + stack_gap - (bounds("uni030A")[1] - marks["uni030A"][1].YCoordinate)
                    anchors[cls] = raised
        bases[name] = anchors

    # Letters with no anchors at all: ŋ takes n's, ə takes e's, centred.
    for name, like in (("eng", "n"), ("uni0259", "e"), ("uni0271", "m")):
        if name in glyf.keys() and name not in bases and like in bases:
            bases[name] = dict(bases[like])

    def at(x, y):
        anchor = ot.Anchor()
        anchor.Format, anchor.XCoordinate, anchor.YCoordinate = 1, round(x), round(y)
        return anchor

    # Accented letters drawn whole (ą): their letter's anchors, the top one raised above any accent there.
    for codepoint, name in list(cmap.items()):
        if name in bases or classes.get(name) == 3:
            continue
        parts = unicodedata.normalize("NFD", chr(codepoint))
        letter = cmap.get(ord(parts[0]))
        if len(parts) < 2 or letter not in bases:
            continue
        anchors = dict(bases[letter])
        if any(cmap.get(ord(m)) in marks and marks[cmap[ord(m)]][0] in (TOP, CAP_TOP) for m in parts[1:]):
            for cls in (TOP, CAP_TOP):
                if cls in anchors:
                    anchors[cls] = at(anchors[cls].XCoordinate, bounds(name)[3] + stack_gap - (bounds("uni030A")[1] - marks["uni030A"][1].YCoordinate))
        bases[name] = anchors

    # A mark above where Newsreader has only the capitals' form of it (S̄, h́) or none (t́): at the letter's top, over
    # its middle; and an ogonek where it has none (m̨), under its middle.
    for name, anchors in bases.items():
        if TOP not in anchors:
            middle = anchors.get(CAP_TOP, anchors.get(BOTTOM))
            if middle is not None:
                anchors[TOP] = at(middle.XCoordinate, bounds(name)[3] - 20)
        if 3 not in anchors and BOTTOM in anchors and anchors[BOTTOM].YCoordinate == 0:
            anchors[3] = at(anchors[BOTTOM].XCoordinate, 0)

    # Letters with two accents above (ḗ ṓ): the letter with the first, as Newsreader composes it (ē), and the second on
    # its raised anchor.
    for codepoint in range(0x1E00, 0x1F00):
        if codepoint in cmap:
            continue
        parts = unicodedata.normalize("NFD", chr(codepoint))
        first = unicodedata.normalize("NFC", parts[:2]) if len(parts) == 3 else ""
        first = cmap.get(ord(first)) if len(first) == 1 else None
        mark = cmap.get(ord(parts[-1]))
        if not first or first not in bases or mark not in marks:
            continue
        placed = place(first, mark)
        if not placed:
            continue
        layout = [(first, 0, 0, None), (placed[0], placed[2], placed[3], None)]
        name = f"uni{codepoint:04X}"
        put(name, codepoint, composite(layout, hmtx[first][0]), 1, composite_deltas(layout, first))
        decompose[name] = [first, placed[0]]
        bases[name] = dict(bases[first])

    # Subscript figures, ₓ and ⁺: the figures, x and + of a heavier weight, scaled down, and moved with the weight.
    def scaled(source_name, name, codepoint, dy):
        # The figures' proportional forms (two.lf), which the tabular ones are made of.
        if f"{source_name}.lf" in glyf.keys():
            source_name = f"{source_name}.lf"
        glyph = Glyph()
        original = heavy["glyf"][source_name]
        assert not original.isComposite(), source_name
        glyph.numberOfContours = original.numberOfContours
        coords, ends, flags = original.getCoordinates(heavy["glyf"])
        coords = coords.copy()
        coords.scale((SUB_SCALE, SUB_SCALE))
        coords.translate((0, dy))
        glyph.coordinates, glyph.endPtsOfContours, glyph.flags = coords, ends, flags
        glyph.program = ttProgram.Program()
        glyph.program.fromBytecode(b"")
        advance = round(heavy["hmtx"][source_name][0] * SUB_SCALE) + 30
        glyph.coordinates.translate((15, 0))
        deltas = []
        for variation in full_deltas(source_name):
            deltas.append(TupleVariation(dict(variation.axes), [(round(x * SUB_SCALE), round(y * SUB_SCALE)) for x, y in variation.coordinates]))
        hmtx.metrics[name] = (advance, 0)
        add(name, glyph, 1, deltas)
        for table in font["cmap"].tables:
            if table.isUnicode():
                table.cmap[codepoint] = name
        cmap[codepoint] = name

    for digit, figure in enumerate(["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]):
        scaled(figure, f"uni{0x2080 + digit:04X}", 0x2080 + digit, SUB_DROP)
    scaled("x", "uni2093", 0x2093, SUB_DROP)
    scaled("plus", "uni207A", 0x207A, 1360 - round(bounds("plus")[3] * SUB_SCALE) - 40)
    # Superscript small letters (Avestan xᵛ), the same way, on a line where an x-height letter's top meets the capitals'.
    superscripts = {0x1D43: "a", 0x1D47: "b", 0x1D48: "d", 0x1D49: "e", 0x1D4D: "g", 0x1D4F: "k", 0x1D50: "m", 0x1D52: "o", 0x1D56: "p", 0x1D57: "t", 0x1D58: "u", 0x1D5B: "v", 0x02B0: "h", 0x02B2: "j", 0x02B3: "r", 0x02B7: "w", 0x02B8: "y", 0x02E1: "l", 0x02E2: "s", 0x02E3: "x", 0x207F: "n", 0x2071: "i"}
    for codepoint, letter in superscripts.items():
        if codepoint not in cmap and not heavy["glyf"][letter].isComposite():
            scaled(letter, f"uni{codepoint:04X}", codepoint, 1340 - round(font["OS/2"].sxHeight * SUB_SCALE))

    # ɱ: one outline, m's own, its right stem's foot (the roman's serif, the italic's exit stroke) cut away and the
    # dotless j's hooked descender put in its place, joined to the stem's two sides. The points keep the variations of
    # the glyph they came from, the descender's moved with the stem, so it holds together at every weight.
    if 0x0271 not in cmap:
        m_coords, m_ends, m_flags = glyf["m"].getCoordinates(glyf)
        j_coords, j_ends, j_flags = glyf["uni0237"].getCoordinates(glyf)
        width = hmtx["m"][0]
        m_points, j_points = list(m_coords), list(j_coords)
        # The foot: around the lowest point at the right, the points of its contour low down and well to the right.
        foot_point = max((k for k, (x, y) in enumerate(m_points) if y <= 0), key=lambda k: m_points[k][0])
        contour = next(c for c, end in enumerate(m_ends) if foot_point <= end)
        first, last = (m_ends[contour - 1] + 1 if contour else 0), m_ends[contour]
        size = last - first + 1
        in_foot = lambda k: m_points[k][1] < 300 and m_points[k][0] > width * 0.6
        start = foot_point
        while in_foot(first + (start - first - 1) % size) and first + (start - first - 1) % size != foot_point:
            start = first + (start - first - 1) % size
        foot = [start]
        while in_foot(first + (foot[-1] - first + 1) % size) and first + (foot[-1] - first + 1) % size != start:
            foot.append(first + (foot[-1] - first + 1) % size)
        before, after = first + (foot[0] - first - 1) % size, first + (foot[-1] - first + 1) % size
        # The descender: the j's points below its stem's foot, in order round its (one) outline.
        low = [k for k, (x, y) in enumerate(j_points) if y < 50]
        j_size = len(j_points)
        begin = next(k for k in low if (k - 1) % j_size not in low)
        tail = [begin]
        while (tail[-1] + 1) % j_size in low and (tail[-1] + 1) % j_size != begin:
            tail.append((tail[-1] + 1) % j_size)

        # Its sides lined up with the stem's: where each side of m's stem, carried on, meets the descender's ends.
        def side_x(a, b, y):
            (x1, y1), (x2, y2) = m_points[a], m_points[b]
            return x1 + (x2 - x1) * (y - y1) / (y2 - y1) if y2 != y1 else x1

        right_side = side_x(before, foot[0], j_points[tail[0]][1])
        left_side = side_x(foot[-1], after, j_points[tail[-1]][1])
        shift = round(((right_side - j_points[tail[0]][0]) + (left_side - j_points[tail[-1]][0])) / 2)

        # The new outline: m's points round to the foot, then the descender's, then on from the stem's other side.
        cut = set(foot)
        rebuilt = []
        ends = []
        for c, end in enumerate(m_ends):
            begin_c = m_ends[c - 1] + 1 if c else 0
            for k in range(begin_c, end + 1):
                if k in cut:
                    if k == foot[0]:
                        rebuilt.extend(("j", t) for t in tail)
                    continue
                rebuilt.append(("m", k))
            ends.append(len(rebuilt) - 1)
        coords = [(m_points[k][0], m_points[k][1]) if src == "m" else (j_points[k][0] + shift, j_points[k][1]) for src, k in rebuilt]
        flags = [m_flags[k] if src == "m" else j_flags[k] for src, k in rebuilt]
        glyph = Glyph()
        glyph.numberOfContours = len(ends)
        glyph.coordinates = GlyphCoordinates(coords)
        glyph.endPtsOfContours = ends
        glyph.flags = bytearray(f & 1 for f in flags)
        glyph.program = ttProgram.Program()
        glyph.program.fromBytecode(b"")
        # Its variations: m's points move as m's do; the descender's as the j's, and with the stem's foot.
        m_deltas = {tuple(sorted(v.axes.items())): v for v in full_deltas("m")}
        j_deltas = {tuple(sorted(v.axes.items())): v for v in full_deltas("uni0237")}
        deltas = []
        for key, mv in m_deltas.items():
            jv = j_deltas.get(key)
            jd = jv.coordinates if jv else [(0, 0)] * (j_size + 4)
            follow = ((mv.coordinates[before][0] + mv.coordinates[after][0]) - (jd[tail[0]][0] + jd[tail[-1]][0])) / 2
            points = [mv.coordinates[k] if src == "m" else (jd[k][0] + follow, jd[k][1]) for src, k in rebuilt]
            deltas.append(TupleVariation(dict(mv.axes), [(round(x), round(y)) for x, y in points] + list(mv.coordinates[-4:])))
        hmtx.metrics["uni0271"] = (width, 0)
        add("uni0271", glyph, 1, deltas)
        for table in font["cmap"].tables:
            if table.isUnicode():
                table.cmap[0x0271] = "uni0271"
        cmap[0x0271] = "uni0271"
        bases["uni0271"] = dict(bases["m"])

    # ʻ ˊ ˋ: the turned comma, the acute and the grave as letters.
    for codepoint, like in ((0x02BB, "quoteleft"), (0x02CA, "acute"), (0x02CB, "grave")):
        if codepoint not in cmap:
            layout = [(like, 0, 0, None)]
            put(f"uni{codepoint:04X}", codepoint, composite(layout, hmtx[like][0]), 1, composite_deltas(layout, like))

    # ʾ ʿ: half rings, as thick and as high as the ring above, drawn anew (they don't change with the weight).
    ring = bounds("uni030A")
    coords, ends, _ = glyf["uni030A"].getCoordinates(glyf)
    inner = coords[ends[0] + 1 :] if len(ends) > 1 else coords
    inner_width = max(x for x, _ in inner) - min(x for x, _ in inner)
    outer_r = (ring[2] - ring[0]) / 2
    inner_r = min(inner_width / 2, outer_r * 0.6)
    middle_y = 1180
    for codepoint, side in ((0x02BE, 1), (0x02BF, -1)):
        if codepoint in cmap:
            continue
        pen = TTGlyphPen(None)
        centre_x = 90 + (0 if side == 1 else outer_r)
        steps = 8

        def arc(radius, start, end):
            points = []
            for i in range(steps + 1):
                angle = math.radians(start + (end - start) * i / steps)
                points.append((centre_x + side * radius * math.cos(angle), middle_y + radius * math.sin(angle)))
            return points

        outer = arc(outer_r, 90, -90)
        inside = arc(inner_r, -90, 90)
        pen.moveTo(outer[0])
        for i in range(1, len(outer)):
            mid = math.radians(90 - 180 * (i - 0.5) / steps)
            reach = outer_r / math.cos(math.radians(90 / steps))
            pen.qCurveTo((centre_x + side * reach * math.cos(mid), middle_y + reach * math.sin(mid)), outer[i])
        pen.lineTo(inside[0])
        for i in range(1, len(inside)):
            mid = math.radians(-90 + 180 * (i - 0.5) / steps)
            reach = inner_r / math.cos(math.radians(90 / steps))
            pen.qCurveTo((centre_x + side * reach * math.cos(mid), middle_y + reach * math.sin(mid)), inside[i])
        pen.closePath()
        glyph = pen.glyph()
        if side == -1:
            # Drawn mirrored, so its outline runs the other way round: turn it back.
            glyph.coordinates = type(glyph.coordinates)(list(reversed(list(glyph.coordinates))))
            glyph.flags = list(reversed(glyph.flags))
        glyph.program = ttProgram.Program()
        glyph.program.fromBytecode(b"")
        name = f"uni{codepoint:04X}"
        hmtx.metrics[name] = (round(outer_r + 180), 0)
        add(name, glyph, 1)
        for table in font["cmap"].tables:
            if table.isUnicode():
                table.cmap[codepoint] = name

    # The mark lookup, with the new marks and bases.
    font.setGlyphOrder(list(glyf.glyphOrder))
    glyph_map = font.getReverseGlyphMap(rebuild=True)
    rebuilt = otl.buildMarkBasePosSubtable({g: (c, a) for g, (c, a) in marks.items()}, bases, glyph_map)
    if wrapped:
        mark_lookup.SubTable[0].ExtSubTable = rebuilt
    else:
        mark_lookup.SubTable[0] = rebuilt

    # ccmp: each new letter into its letter and marks, before the marks are placed.
    gsub = font["GSUB"].table
    lookup = otl.buildLookup([otl.buildMultipleSubstSubtable(decompose)])
    gsub.LookupList.Lookup.append(lookup)
    gsub.LookupList.LookupCount = len(gsub.LookupList.Lookup)
    record = ot.FeatureRecord()
    record.FeatureTag = "ccmp"
    record.Feature = ot.Feature()
    record.Feature.FeatureParams = None
    record.Feature.LookupListIndex = [len(gsub.LookupList.Lookup) - 1]
    record.Feature.LookupCount = 1
    gsub.FeatureList.FeatureRecord.append(record)
    gsub.FeatureList.FeatureCount = len(gsub.FeatureList.FeatureRecord)
    feature_index = gsub.FeatureList.FeatureCount - 1
    for script in gsub.ScriptList.ScriptRecord:
        systems = [script.Script.DefaultLangSys] + [r.LangSys for r in script.Script.LangSysRecord]
        for system in systems:
            if system is not None:
                system.FeatureIndex.append(feature_index)
                system.FeatureCount = len(system.FeatureIndex)

    del font["HVAR"]
    add_HVAR(font)
    font.flavor = "woff2"
    font.save(target)
    print(f"{target.relative_to(ROOT)}: {len(decompose)} letters built, {target.stat().st_size // 1024} KB")


if __name__ == "__main__":
    for style, source in SOURCES.items():
        patch(source, ROOT / f"src/fonts/newsreader-{style}.woff2")
    sys.exit(0)
