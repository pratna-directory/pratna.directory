"""
The ETCBC Targum corpus's Neofiti and Fragment Targums (P and V) read into verse texts, for the Targums' build
(buildTargums in build-shastra.mts), from its XML (github.com/ETCBC/targum, xml/<date>/, CC BY-NC 4.0), which is
too large to keep (135 MB for Neofiti alone, a word to an element). Written to assets/books/Targums/ETCBC as
{book: {chapter: {verse: text}}}.

A verse is its segments in order, each its words (segment_utf8): the text as it stands (unmarked_text,
marked_text); a variant reading, an interlinear or marginal one in square brackets after it; an editor's addition
in angle brackets; a scribe's or editor's deletion in round brackets, as Sefaria prints Neofiti.

    python -I scripts/extract-etcbc-targums.py "<the corpus's xml/<date> folder>" assets/books/Targums/ETCBC
"""
import html
import json
import os
import re
import sys

source, target = sys.argv[1], sys.argv[2]
WANTED = {"neofiti_full": "neofiti", "fragment_targum_p": "fragment-p", "fragment_targum_v": "fragment-v"}
TAG = re.compile(r"<(book|chapter|verse|segment)\b([^>]*)>")
ATTR = re.compile(r'(\w+)="([^"]*)"')


def shown(kind: str, words: str) -> str:
    if kind in ("unmarked_text", "marked_text", "broken_text"):
        return words
    if kind == "incomplete":
        return f"{words}…"
    if kind in ("variant", "interlinear", "interlinear_note", "marginal"):
        return f"[{words}]"
    if kind == "addition":
        return f"⟨{words}⟩"
    if kind in ("scribal_deletion", "editorial_deletion"):
        return f"({words})"
    raise ValueError(f"segment type {kind}")


os.makedirs(target, exist_ok=True)
out: dict[str, dict] = {name: {} for name in WANTED.values()}
for folder in sorted(os.listdir(source)):
    name = re.sub(r"^\d+_", "", folder)
    if name not in WANTED:
        continue
    for file in os.listdir(os.path.join(source, folder)):
        if not file.endswith(".xml"):
            continue
        text = open(os.path.join(source, folder, file), encoding="utf-8").read()
        book = chapter = verse = None
        corpus = out[WANTED[name]]
        for match in TAG.finditer(text):
            attrs = dict(ATTR.findall(match.group(2)))
            kind = match.group(1)
            if kind == "book":
                book = attrs["book"]
            elif kind == "chapter":
                chapter = attrs["chapter"]
            elif kind == "verse":
                verse = attrs["verse"]
                corpus.setdefault(book, {}).setdefault(chapter, {})[verse] = []
            elif attrs.get("segment_utf8"):
                # A few segments have no words (an addition marked where nothing is added).
                corpus[book][chapter][verse].append(shown(attrs["type"], html.unescape(attrs["segment_utf8"])))
for name, corpus in out.items():
    for chapters in corpus.values():
        for verses in chapters.values():
            for verse, parts in verses.items():
                verses[verse] = re.sub(r"\s+", " ", " ".join(parts)).strip()
    json.dump(corpus, open(os.path.join(target, f"{name}.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(name, {book: sum(len(v) for v in chapters.values()) for book, chapters in corpus.items()})
