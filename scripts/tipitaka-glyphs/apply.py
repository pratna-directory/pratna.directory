"""
Applies plan.json to assets/books/Tipitaka/Bengali/raw and aligned: the n-th glyph of a book in either file gets the
n-th edit (both files hold the book's glyphs in the same order). Pass --write to write; otherwise it only checks.
"""
import collections, html, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..", "assets", "books", "Tipitaka", "Bengali")
WORK = os.path.join(ROOT, "glyphs-work")  # the steps' files, gitignored with the rest of ROOT
os.makedirs(WORK, exist_ok=True)

ALIGNED = {"milinda": "mil", "netti": "ne", "petakopadesa": "pe"}
plan = json.load(open(os.path.join(WORK, "plan.json"), encoding="utf8"))
pdf = json.load(open(os.path.join(WORK, "dingbats.json"), encoding="utf8"))["occurrences"]
sys.path.insert(0, HERE)
from glyphs import char_for  # noqa: E402
write = "--write" in sys.argv
GLYPH = re.compile(r"[\uf000-\uf0ff]")
LETTER = re.compile(r"[\u0980-\u09ff]")
# A glyph inside a note's text: the commonest font for its code.
fonts = collections.defaultdict(collections.Counter)
for o in pdf: fonts[o["code"]][o["font"]] += 1
note_text = lambda t: html.escape(GLYPH.sub(lambda m: char_for(fonts[ord(m.group())].most_common(1)[0][0], ord(m.group())) or "", t), quote=False)


def spliced_end(p, at, note):
    """Where a note's first line, spliced into p at the glyph at `at`, ends: as far as the note's letters run on."""
    key = "".join(LETTER.findall(note))
    k, end, i = 0, at + 1, at + 1
    while i < len(p) and k < len(key):
        ch = p[i]
        if ch == "<": break
        if LETTER.match(ch):
            if ch != key[k]: break
            k += 1; end = i + 1
        i += 1
    # Back to the end of a word, then over the punctuation after it.
    if end < len(p) and LETTER.match(p[end]):
        space = p.rfind(" ", at, end)
        end = space if space > at else end
    while end < len(p) and p[end] in "।.,;:)]’”?!":
        end += 1
    return end, k


def edit(p, at, e, report):
    g = p[at]
    if e["op"] == "char":
        c = e["char"]
        if c == "—" and e["font"] == "Symbol" and e["code"] == 0xF02D and re.search(r"[০-৯0-9]\s*$", p[:at]) and re.match(r"\s*[০-৯0-9]", p[at + 1:]):
            c = "−"
        return p[:at] + c + p[at + 1:]
    if e["op"] == "note":
        return p[:at] + f'<sup class="footnote-marker">{e["marker"]}</sup><i class="footnote">{note_text(e["note"])}</i>' + p[at + 1:]
    if e["op"] in ("cut", "cutnote"):
        end, k = spliced_end(p, at, e["note"])
        report["spliced letters"].append(k)
        if e["op"] == "cutnote":
            new = f'<sup class="footnote-marker">{e["marker"]}</sup><i class="footnote">{note_text(e["note"])}</i>'
            return (p[:at].rstrip() + new + " " + p[end:].lstrip()).rstrip()
        return (p[:at].rstrip() + " " + p[end:].lstrip()).strip()
    return p


report = collections.defaultdict(list)
for book, edits in plan.items():
    raw_file = os.path.join(ROOT, "raw", book + ".json")
    al_file = os.path.join(ROOT, "aligned", ALIGNED.get(book, book) + ".json")
    raw = json.load(open(raw_file, encoding="utf8"))
    al = json.load(open(al_file, encoding="utf8"))
    for name, data, rows in (("raw", raw, lambda d: [(c["paragraphs"], i) for c in d["chapters"] for i in range(len(c["paragraphs"]))]),
                             ("aligned", al, lambda d: [(c["bn"], i) for c in d["chapters"] for i in range(len(c["bn"])) if isinstance(c["bn"][i], str)])):
        n = 0
        for lst, i in rows(data):
            p = lst[i]
            spots = [m.start() for m in GLYPH.finditer(p)]
            mine = edits[n:n + len(spots)]
            for e, at in zip(mine, spots):
                if e["code"] != ord(p[at]): sys.exit(f"{book} {name}: glyph {n} is {hex(ord(p[at]))}, the plan has {hex(e['code'])}")
            for at, e in sorted(zip(spots, mine), key=lambda x: -x[0]):
                p = edit(p, at, e, report)
            n += len(spots)
            lst[i] = p
        if n != len(edits): sys.exit(f"{book} {name}: {n} glyphs, the plan has {len(edits)}")
        left = sum(len(GLYPH.findall(x)) for x in json.dumps(data, ensure_ascii=False).split("\n"))
        report[f"{name} glyphs left"].append(left)
        if write:
            with open(raw_file if name == "raw" else al_file, "w", encoding="utf8", newline="\r\n") as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
print({k: (sum(v) if "left" in k else (len(v), min(v), sum(v) / len(v))) for k, v in report.items()})
print("written" if write else "checked only (pass --write)")
