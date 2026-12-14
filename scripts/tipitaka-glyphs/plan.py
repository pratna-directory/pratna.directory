"""
The edits for each symbol glyph in the Bengali source files (assets/books/Tipitaka/Bengali/raw), from dingbats.json,
match.json and notes.json: a footnote mark whose note was lost becomes <sup class="footnote-marker">…</sup><i
class="footnote">…</i>; a note's first line spliced into the text goes; every other glyph becomes the Unicode
character its font drew. Writes plan.json: per book, per glyph in order, the edit.
"""
import collections, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..", "assets", "books", "Tipitaka", "Bengali")
WORK = os.path.join(ROOT, "glyphs-work")  # the steps' files, gitignored with the rest of ROOT
os.makedirs(WORK, exist_ok=True)
sys.path.insert(0, HERE)
from glyphs import marker, char_for as char  # noqa: E402

pdf = json.load(open(os.path.join(WORK, "dingbats.json"), encoding="utf8"))["occurrences"]
m = json.load(open(os.path.join(WORK, "match.json"), encoding="utf8"))
src, pairs = m["src"], m["pairs"]
notes = json.load(open(os.path.join(WORK, "notes.json"), encoding="utf8"))

# Each source glyph's font: its paired PDF glyph's, else the commonest font for its code in its book's volume.
font_of = {j: pdf[i]["font"] for i, j, _ in pairs}
vol_of_book = collections.Counter()
for i, j, _ in pairs: vol_of_book[(src[j]["book"], pdf[i]["volume"])] += 1
book_vol = {}
for (b, v), n in vol_of_book.most_common():
    book_vol.setdefault(b, v)
by_code = collections.defaultdict(collections.Counter)
for o in pdf: by_code[(o["volume"], o["code"])][o["font"]] += 1
glob_code = collections.defaultdict(collections.Counter)
for o in pdf: glob_code[o["code"]][o["font"]] += 1
for j, s in enumerate(src):
    if j not in font_of:
        c = by_code.get((book_vol.get(s["book"]), s["code"])) or glob_code[s["code"]]
        font_of[j] = c.most_common(1)[0][0]

src_of_pdf = {i: j for i, j, _ in pairs}
edits = {}  # src index -> edit
problems = collections.Counter(); unplaced = []

# Notes not in the text (or only their first line): to their marks on the same page, in order.
for note in notes:
    if note["kind"] == "linked": continue
    o = pdf[note["pdf"]]
    page_notes = [n for n in notes if n["volume"] == note["volume"] and n["page"] == note["page"] and n["code"] == note["code"]]
    marks = [i for i, p in enumerate(pdf) if p["volume"] == o["volume"] and p["page"] == o["page"] and p["code"] == o["code"] and p["where"] in ("body", "in-note")]
    raised = [i for i in marks if pdf[i].get("raised")]
    marks = raised if len(raised) >= len(page_notes) else marks
    k = page_notes.index(note)
    if k >= len(marks):
        # A note carried to the next page: a mark at the foot of the page before that its notes don't use.
        before = [n for n in notes if n["volume"] == note["volume"] and n["page"] == note["page"] - 1 and n["code"] == note["code"]]
        prev = [i for i, p in enumerate(pdf) if p["volume"] == o["volume"] and p["page"] == o["page"] - 1 and p["code"] == o["code"] and p["where"] in ("body", "in-note")]
        spare = prev[len(before):]
        if spare:
            marks, k = marks + [spare[-1]], len(marks)
            problems["note set at a mark on the page before"] += 1
    if k >= len(marks) or marks[k] not in src_of_pdf:
        if note["kind"] == "spliced":
            # No mark in the text to hang it on: the note stands where its first line was spliced in.
            heads = [jj for jj, s in enumerate(src) if s["book"] == note["book"] and s["ch"] == note["ch"] and s["para"] == note["para"] and note["start"] - 5 <= s["at"] < note["start"]]
            if heads:
                c = char(o["font"], o["code"]) or chr(o["code"])
                edits[heads[0]] = {"op": "cutnote", "marker": marker(c), "note": re.sub(r"^[\uf000-\uf0ff\s.:]+", "", note["text"]).strip()}
                problems["note set where its line was spliced"] += 1; continue
        problems["note without its mark in the text"] += 1; unplaced.append(note); continue
    j = src_of_pdf[marks[k]]
    c = char(o["font"], o["code"]) or chr(o["code"])
    edits[j] = {"op": "note", "marker": marker(c), "note": re.sub(r"^[\uf000-\uf0ff\s.:]+", "", note["text"]).strip()}
    if note["kind"] == "spliced":
        # The glyph heading the spliced line, and the line: as far as the note's letters run on in the text.
        heads = [jj for jj, s in enumerate(src) if s["book"] == note["book"] and s["ch"] == note["ch"] and s["para"] == note["para"] and note["start"] - 5 <= s["at"] < note["start"]]
        if not heads:
            problems["spliced line without its glyph"] += 1; continue
        edits[heads[0]] = {"op": "cut", "start": note["start"], "note": note["text"]}

# Every other glyph: its character.
for j, s in enumerate(src):
    if j in edits: continue
    c = char(font_of[j], s["code"])
    if not c:
        problems[f"no character for {font_of[j]} {hex(s['code'])}"] += 1; continue
    edits[j] = {"op": "char", "char": c}

print(collections.Counter(e["op"] for e in edits.values()), dict(problems))
print("glyphs without an edit:", len(src) - len(edits))
for n in unplaced: print("  unplaced:", n["volume"][:30], n["page"], hex(n["code"]), n["text"][:60])
plan = collections.defaultdict(list)
for j, s in enumerate(src):
    plan[s["book"]].append({**s, "font": font_of[j], **edits.get(j, {"op": "keep"})})
for b in plan: plan[b].sort(key=lambda e: (e["ch"], e["para"], e["at"]))
json.dump(plan, open(os.path.join(WORK, "plan.json"), "w", encoding="utf8"), ensure_ascii=False, indent=0)
