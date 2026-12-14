"""
The Shijing's 305 poems in traditional characters, as the Thesaurus Linguae Sericae's text gives them, cut out of
it by the chinese-poetry project's simplified copy (which has each poem and its stanzas but is in simplified
characters). TLS's paragraphs run the Mao prefaces and the stanza-count notes into the poems, so each stanza is
found in TLS's characters in order: the first place, after the stanza before, whose characters are mostly the
same, a simplified one counting as the same as the traditional one it stands for in the two texts' common runs. A stanza TLS gives twice (殷其靁's first) is left out the second time.
Writes assets/books/Chinese Works/Shijing/Derived/Poems/poems.json: each poem's TLS title and stanzas.

    python scripts/shijing-poems.py
"""
import difflib
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
DIR = os.path.join(ROOT, "assets", "books", "Chinese Works", "Shijing")
HAN = re.compile(r"[\u3400-\u9fff\U00020000-\U0002ffff]")

chapters = json.load(open(os.path.join(DIR, "Derived", "TLS", "text.json"), encoding="utf8"))["chapters"]
tls = "".join(p for c in chapters for p in c["paragraphs"])
at = [m.start() for m in HAN.finditer(tls)]
han = "".join(tls[i] for i in at)
simple = json.load(open(os.path.join(DIR, "Originals", "Chinese Poetry JSON", "Shijing.json"), encoding="utf8"))
whole = "".join(HAN.findall("".join(s for p in simple for s in p["content"])))

# Characters that differ only in their form: where the two texts run alike, a short stretch of the same length
# that differs is the same text in its other form.
same = set()
for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, whole, han, autojunk=False).get_opcodes():
    if tag in ("equal", "replace") and i2 - i1 == j2 - j1 and i2 - i1 < 6:
        same.update(zip(whole[i1:i2], han[j1:j2]))
alike = lambda a, b: a == b or (a, b) in same
score = lambda s, q: sum(alike(a, b) for a, b in zip(s, han[q : q + len(s)])) / len(s)


def find(s, start, least):
    for q in range(start, min(len(han) - 1, start + 3000)):
        if score(s[:8], q) >= least and score(s, q) >= least:
            return q
    return None


poems = []
p = 0
for number, poem in enumerate(simple, 1):
    stanzas = []
    for stanza in poem["content"]:
        s = "".join(HAN.findall(stanza))
        q = find(s, p, 0.6)
        if q is None:
            q = find(s, p, 0.4)
        if q is None:
            sys.exit(f"Shijing {number} {poem['title']}: not found: {stanza}")
        # Where that's the stanza before again, word for word, TLS gives it twice (殷其靁's first, one character
        # from its second): the stanza is after it.
        before = "".join(HAN.findall(tls[slice(*stanzas[-1])])) if stanzas else ""
        if before and han[q : q + len(before)] == before:
            q = find(s, q + len(before), 0.6)
        # Its end: where its last characters are, a few either way of its length, for a word more or less.
        n = max(range(max(1, len(s) - 4), len(s) + 5), key=lambda length: (sum(alike(a, b) for a, b in zip(s[-4:], han[q + length - 4 : q + length])), -abs(length - len(s))))
        start, end = at[q], at[q + n - 1] + 1
        while end < len(tls) and not HAN.match(tls[end]) and tls[end] not in "《\n":
            end += 1
        # The text between it and the stanza before is a title, a preface or a note, never the poem's.
        skipped = "".join(HAN.findall(tls[stanzas[-1][1] : start])) if stanzas else ""
        if skipped and skipped == "".join(HAN.findall(tls[slice(*stanzas[-1])])):
            print(f"Shijing {number} {poem['title']}: a repeat of the stanza before left out: {tls[stanzas[-1][1]:start].strip()}")
        elif len(skipped) > 2:
            sys.exit(f"Shijing {number}: text skipped: {tls[stanzas[-1][1]:start]}")
        stanzas.append((start, end))
        p = q + n
    # Its title, in TLS's form: the last 《…》 before it of the simplified title's length and characters.
    before = tls[max(0, stanzas[0][0] - 3000) : stanzas[0][0]]
    titles = [t for t in re.findall(r"《([^》]+)》", before) if len(t) == len(poem["title"]) and sum(alike(a, b) for a, b in zip(poem["title"], t)) * 2 >= len(t)]
    if not titles:
        sys.exit(f"Shijing {number} {poem['title']}: no title")
    poems.append({"number": number, "title": titles[-1], "group": poem["chapter"], "section": poem["section"], "stanzas": [tls[a:b].strip() for a, b in stanzas]})

out = os.path.join(DIR, "Derived", "Poems")
os.makedirs(out, exist_ok=True)
json.dump({"source": "Derived/TLS/text.json, cut by Originals/Chinese Poetry JSON/Shijing.json (scripts/shijing-poems.py)", "poems": poems}, open(os.path.join(out, "poems.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
print(f"{len(poems)} poems, {sum(len(p['stanzas']) for p in poems)} stanzas")
