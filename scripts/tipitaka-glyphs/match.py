"""Pair the PDFs' symbol glyphs (dingbats.json) with the ones in the Bengali source files, by the letters around them."""
import collections, glob, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..", "assets", "books", "Tipitaka", "Bengali")
WORK = os.path.join(ROOT, "glyphs-work")  # the steps' files, gitignored with the rest of ROOT
os.makedirs(WORK, exist_ok=True)

pdf = json.load(open(os.path.join(WORK, "dingbats.json"), encoding="utf8"))["occurrences"]
letters = lambda s: re.sub(r"<i class=\"footnote\">.*?</i>|<[^>]+>|[^\u0980-\u09ff]", "", s)

# The source's glyphs: raw files, paragraph by paragraph.
src = []
for f in sorted(glob.glob(os.path.join(ROOT, "raw", "*.json"))):
    book = os.path.basename(f)[:-5]
    if book.startswith("_"): continue
    d = json.load(open(f, encoding="utf8"))
    flat = [(ci, pi, p) for ci, c in enumerate(d["chapters"]) for pi, p in enumerate(c["paragraphs"])]
    for k, (ci, pi, p) in enumerate(flat):
        for m in re.finditer(r"[\uf000-\uf0ff]", p):
            before = (flat[k - 1][2] if k else "") + " " + p[: m.start()]
            after = p[m.end():] + " " + (flat[k + 1][2] if k + 1 < len(flat) else "")
            src.append({"book": book, "ch": ci, "para": pi, "at": m.start(), "code": ord(m.group()), "b": letters(before)[-12:], "a": letters(after)[:8]})

# The glyphs heading a note spliced into the text are the notes' own, not marks (notes.py, run before).
notes_file = os.path.join(WORK, "notes.json")
heads = set()
if os.path.exists(notes_file):
    for n in json.load(open(notes_file, encoding="utf8")):
        if n["kind"] == "spliced":
            for j, s in enumerate(src):
                if s["book"] == n["book"] and s["ch"] == n["ch"] and s["para"] == n["para"] and n["start"] - 5 <= s["at"] < n["start"]:
                    heads.add(j)


def score(o, s):
    b, a = letters(o.get("before", "")), letters(o.get("after", ""))
    sb = next((n for n in range(min(len(b), len(s["b"])), 0, -1) if b[-n:] == s["b"][-n:]), 0)
    sa = next((n for n in range(min(len(a), len(s["a"])), 0, -1) if a[:n] == s["a"][:n]), 0)
    return sb + sa if sb >= 3 else 0  # a mark follows its word

# Each book's volume: where its surest pairs are.
votes = collections.defaultdict(collections.Counter)
for i, o in enumerate(pdf):
    if o["where"] == "note": continue
    for j, s in enumerate(src):
        if s["code"] == o["code"] and score(o, s) >= 12: votes[s["book"]][o["volume"]] += 1
volumes_of = {b: {v for v, n in c.items() if n >= 2} for b, c in votes.items()}

used, pairs, miss = set(heads), [], []
for i, o in enumerate(pdf):
    if o["where"] == "note": continue
    cands = [(score(o, s), j) for j, s in enumerate(src) if s["code"] == o["code"] and j not in used and o["volume"] in volumes_of.get(s["book"], ())]
    best = max(cands, default=(0, None))
    if best[0] >= 6:
        used.add(best[1]); pairs.append((i, best[1], best[0]))
    else:
        miss.append(i)
# A second pass: a glyph left over is looked for between the PDF places of its paired neighbours in the book.
taken = {i for i, _, _ in pairs}
at_src = {j: i for i, j, _ in pairs}
order = sorted(range(len(src)), key=lambda j: (src[j]["book"], src[j]["ch"], src[j]["para"], src[j]["at"]))
for n, j in enumerate(order):
    if j in used: continue
    book = src[j]["book"]
    prev = next((at_src[order[k]] for k in range(n - 1, -1, -1) if src[order[k]]["book"] == book and order[k] in at_src), None)
    nxt = next((at_src[order[k]] for k in range(n + 1, len(order)) if src[order[k]]["book"] == book and order[k] in at_src), None)
    lo = prev if prev is not None else (nxt - 400 if nxt is not None else None)
    hi = nxt if nxt is not None else (prev + 400 if prev is not None else None)
    if lo is None: continue
    vol = pdf[prev if prev is not None else nxt]["volume"]
    cands = [i for i in range(max(0, lo), min(len(pdf), hi + 1)) if i not in taken and pdf[i]["where"] != "note" and pdf[i]["code"] == src[j]["code"] and pdf[i]["volume"] == vol]
    cands = [i for i in cands if score(pdf[i], src[j]) >= 4]
    if cands:
        i = max(cands, key=lambda i: (score(pdf[i], src[j]), -i))
        used.add(j); taken.add(i); at_src[j] = i; pairs.append((i, j, -1))
print("pdf glyphs outside notes:", sum(o["where"] != "note" for o in pdf), "paired:", len(pairs), "unpaired:", len(miss))
print("source glyphs:", len(src), "unpaired:", len(src) - len(used), "(of them note heads:", len(heads), ")")
left = collections.Counter((s["book"], hex(s["code"])) for j, s in enumerate(src) if j not in used)
print(left.most_common(30))
json.dump({"src": src, "pairs": pairs, "miss": miss}, open(os.path.join(WORK, "match.json"), "w", encoding="utf8"), ensure_ascii=False)
