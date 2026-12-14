"""
Every symbol-font glyph (U+F020-F0FF) in the Bengali Tipitaka PDFs, with its font, where it stands (in the body,
raised as a note mark or not, or at the head of a footnote), the converted Bengali around it, and for a footnote's
head the footnote's text. Read from the pages' text-drawing operations (get_texttrace): MuPDF's own text lines
repeat stretches of these pages. Writes glyphs-work/dingbats.json. Run by run.py.
"""
import collections, glob, importlib.util, json, os, re, sys
import pymupdf
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..", "assets", "books", "Tipitaka", "Bengali")
WORK = os.path.join(ROOT, "glyphs-work")  # the steps' files, gitignored with the rest of ROOT
os.makedirs(WORK, exist_ok=True)

spec = importlib.util.spec_from_file_location("bijoy", sys.argv[2])
bijoy = importlib.util.module_from_spec(spec); spec.loader.exec_module(bijoy)

DING = lambda c: 0xF000 <= ord(c) <= 0xF0FF
MJ = lambda font: "MJ" in font or font.startswith("Sutonny")
fonts = collections.Counter()


def convert(spans):
    """A line's spans as text: Bijoy runs converted, dingbats kept, other fonts passed through."""
    out, run = [], []
    def flush():
        if run: out.append(bijoy.bijoy_to_unicode("".join(run))); run.clear()
    for s in spans:
        fonts[s["font"]] += len(s["text"])
        if MJ(s["font"]):
            for part in re.split(r"([-])", s["text"]):
                if len(part) == 1 and DING(part): flush(); out.append(part)
                elif part: run.append(part)
        else:
            flush(); out.append(s["text"])
    flush()
    return "".join(out)


def body_size(sizes):
    """The body's type: the largest size with a fair share of the page (a page can hold more notes than text)."""
    total = sum(sizes.values())
    return max(size for size, n in sizes.items() if n >= 0.2 * total)


def lines_of(page):
    spans = []
    for t in page.get_texttrace():
        if t["type"] == 3 or not t["chars"]: continue  # invisible text
        text = "".join(chr(c[0]) for c in t["chars"])
        spans.append({"font": t["font"], "size": t["size"], "text": text, "chars": t["chars"], "x": t["chars"][0][2][0], "y": t["chars"][0][2][1]})
    sizes = collections.Counter()
    for s in spans:
        if MJ(s["font"]): sizes[round(s["size"])] += len(s["text"])
    small = min(9, body_size(sizes) - 3.5) if sizes else 9  # a raised mark: below the body's and the notes' type
    big = sorted((s for s in spans if s["size"] > small), key=lambda s: (s["y"], s["x"]))
    lines = []
    for s in big:
        if lines and abs(lines[-1]["y"] - s["y"]) < 2.5: lines[-1]["spans"].append(s)
        else: lines.append({"y": s["y"], "spans": [s]})
    for s in spans:
        if s["size"] > small: continue
        home = [l for l in lines if 0 <= l["y"] - s["y"] < 10]
        if home: min(home, key=lambda l: l["y"] - s["y"])["spans"].append(s)
        else: lines.append({"y": s["y"] + 6, "spans": [s]})
    lines.sort(key=lambda l: l["y"])
    for l in lines:
        # Each word in its place across the line (a stretch drawn on its own can sit inside another's span), its
        # letters in the order drawn: Bijoy's marks of no width tie on position with their letters.
        chunks = []
        for k, s in enumerate(l["spans"]):
            word = None
            for c in s["chars"]:
                ch = chr(c[0])
                if word is None or (ch == " " and word["text"].strip()):
                    word = {"font": s["font"], "size": s["size"], "text": "", "x": None, "x0": c[2][0], "k": k}
                    chunks.append(word)
                word["text"] += ch
                if word["x"] is None and ch != " ": word["x"] = c[2][0]
        for w in chunks:
            if w["x"] is None: w["x"] = w["x0"]
        chunks.sort(key=lambda w: (round(w["x"], 1), w["k"]))
        runs = []
        for w in chunks:
            if runs and runs[-1]["font"] == w["font"] and runs[-1]["size"] == w["size"]: runs[-1]["text"] += w["text"]
            else: runs.append({"font": w["font"], "size": w["size"], "text": w["text"], "x": w["x"]})
        while runs and not runs[0]["text"].strip(): runs.pop(0)
        l["spans"] = runs
        words = [s for s in l["spans"] if s["text"].strip() and not all(DING(c) for c in s["text"].strip())]
        l["size"] = max(words, key=lambda s: len(s["text"]))["size"] if words else (l["spans"][0]["size"] if l["spans"] else 0)
    return [l for l in lines if l["spans"]]


occ = []
for path in sorted(glob.glob(sys.argv[1] + "/**/*.pdf", recursive=True)):
    volume = os.path.basename(path)
    carry = None  # the last footnote of the page before, for a note running over
    for pno, page in enumerate(pymupdf.open(path)):
        lines = lines_of(page)
        sizes = collections.Counter()
        for l in lines:
            for s in l["spans"]:
                if MJ(s["font"]): sizes[round(s["size"])] += len(s["text"])
        if not sizes: continue
        body = body_size(sizes)
        # The footnotes: the lines in smaller type after the last line in the body's type.
        last_body = max((i for i, l in enumerate(lines) if round(l["size"]) >= body and l["y"] > 45), default=-1)
        notes = []
        for l in lines[last_body + 1:]:
            first = l["spans"][0]
            head = first["text"].lstrip()[:1]
            starts = bool(head) and (first["size"] < l["size"] - 2 or DING(head))
            text = convert(l["spans"]).strip()
            if starts or not notes:
                notes.append({"head": head, "font": first["font"], "lines": [text], "running_on": not starts})
            else:
                notes[-1]["lines"].append(text)
        if notes and notes[0]["running_on"] and carry is not None:
            carry["text"] += " " + " ".join(notes[0]["lines"]); carry["ran_on"] = True
            notes = notes[1:]
        carry = None
        for n in notes:
            if n["head"] and DING(n["head"]):
                t = re.sub(r"\s+", " ", " ".join(n["lines"])).strip()
                t = t[1:].strip() if t.startswith(n["head"]) else t
                t = re.sub(r"^[.:]\s*", "", t)
                occ.append({"volume": volume, "page": pno + 1, "font": n["font"], "code": ord(n["head"]), "where": "note", "text": t})
                carry = occ[-1]
            else:
                carry = None
        # The glyphs in the body and inside notes, with the converted text around them.
        for li, l in enumerate(lines):
            text = convert(l["spans"])
            prev = convert(lines[li - 1]["spans"]) if li else ""
            nxt = convert(lines[li + 1]["spans"]) if li + 1 < len(lines) else ""
            nth = collections.Counter()
            for si, s in enumerate(l["spans"]):
                for ci, c in enumerate(s["text"]):
                    if not DING(c): continue
                    if li > last_body and si == 0 and c == s["text"].lstrip()[:1]: continue  # a note's head, above
                    found = [m.start() for m in re.finditer(re.escape(c), text)]
                    at = found[min(nth[c], len(found) - 1)]
                    nth[c] += 1
                    occ.append({"volume": volume, "page": pno + 1, "font": s["font"], "code": ord(c),
                                "where": "in-note" if li > last_body else "body", "raised": s["size"] < l["size"] - 2,
                                "before": (prev + " " + text[:at])[-40:], "after": (text[at + 1:] + " " + nxt)[:25]})
    print("done", volume, file=sys.stderr, flush=True)

json.dump({"fonts": fonts.most_common(), "occurrences": occ}, open(os.path.join(WORK, "dingbats.json"), "w", encoding="utf8"), ensure_ascii=False, indent=0)
print(len(occ), collections.Counter((o["where"], o.get("raised")) for o in occ))
