"""Each PDF footnote headed by a symbol glyph: is its text in the Bengali source, and where (spliced into a paragraph, or a paragraph of its own)?"""
import collections, glob, json, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..", "assets", "books", "Tipitaka", "Bengali")
WORK = os.path.join(ROOT, "glyphs-work")  # the steps' files, gitignored with the rest of ROOT
os.makedirs(WORK, exist_ok=True)

pdf = json.load(open(os.path.join(WORK, "dingbats.json"), encoding="utf8"))["occurrences"]
L = re.compile(r"[\u0980-\u09ff]")

paras = []  # (book, ch, para, text, letters, index of each letter in text)
for f in sorted(glob.glob(os.path.join(ROOT, "raw", "*.json"))):
    book = os.path.basename(f)[:-5]
    if book.startswith("_"): continue
    for ci, c in enumerate(json.load(open(f, encoding="utf8"))["chapters"]):
        for pi, p in enumerate(c["paragraphs"]):
            idx = [m.start() for m in L.finditer(p)]
            paras.append((book, ci, pi, p, "".join(p[i] for i in idx), idx))

found = collections.Counter(); out = []
for k, o in enumerate(pdf):
    if o["where"] != "note": continue
    key = "".join(L.findall(o["text"]))
    hit = None
    glyph = chr(o["code"])
    for n in (40, 25, 14):
        probe = key[:n]
        if len(probe) < 6: break
        hits = []
        for b, ci, pi, p, ls, idx in paras:
            at = ls.find(probe)
            while at >= 0:
                start = idx[at]
                lead = p[max(0, start - 5):start]
                inside = p.rfind('<i class="footnote">', 0, start) > p.rfind("</i>", 0, start)
                if glyph in lead or inside or n >= 25:
                    hits.append((b, ci, pi, at, p, idx, glyph in lead, inside))
                at = ls.find(probe, at + 1)
        marked = [h for h in hits if h[6] or h[7]]
        if len(marked) == 1 or (not marked and len(hits) == 1):
            hit = (marked or hits)[0]; break
    rec = {"pdf": k, "page": o["page"], "volume": o["volume"], "code": o["code"], "text": o["text"]}
    if hit:
        b, ci, pi, at, p, idx, headed, inside = hit
        start = idx[at]
        whole = start <= 3 and len(L.findall(p)) <= len(key) + 5
        kind = "linked" if inside else "paragraph" if whole else "spliced" if headed else "elsewhere"
        full = ls[at:at + len(key)] == key
        rec.update(book=b, ch=ci, para=pi, start=start, kind=kind, full=full, end=(idx[at + len(key) - 1] + 1) if full else None, around=p[max(0, start - 30):start + 40])
    else:
        rec["kind"] = "missing"
    found[rec["kind"]] += 1; out.append(rec)
print(found)
by = collections.Counter((r.get("book", r["volume"][:30]), r["kind"]) for r in out)
for k, v in sorted(by.items()): print(v, k)
json.dump(out, open(os.path.join(WORK, "notes.json"), "w", encoding="utf8"), ensure_ascii=False, indent=0)
