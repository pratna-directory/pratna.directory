"""
The accented text of Scrivener's 1894 Textus Receptus for the verses SBLGNT leaves out, from Bible Hub's verse pages
(Robinson's electronic text, which the build reads, is unaccented). Writes accented.json beside that text, keyed
"book chapter:verse" with the site's book ids; the build uses it where it has a verse. Run again to refresh.
"""
import json
import re
import time
import urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "assets" / "books" / "New Testament" / "Textus Receptus (Scrivener 1894)" / "accented.json"
BOOKS = {"matt": "matthew", "mark": "mark", "luke": "luke", "john": "john", "acts": "acts", "rom": "romans"}
VERSES = [
    "matt 17:21", "matt 18:11", "matt 23:14",
    "mark 7:16", "mark 9:44", "mark 9:46", "mark 11:26", "mark 15:28",
    "luke 17:36", "luke 23:17", "john 5:4",
    "acts 8:37", "acts 15:34", "acts 24:7", "acts 28:29",
    "rom 16:25", "rom 16:26", "rom 16:27",
]

# The site's text has slips of accent and breathing, set right here as Scrivener prints them; and Romans 16:27 runs on
# into the letter's subscription (πρὸς Ῥωμαίους ἐγράφη…), which isn't part of the verse.
FIXES = [
    ("οὖκ ", "οὐκ "), ("ἀφήσεὶ", "ἀφήσει"), ("ὁ εἴς ", "ὁ εἷς "), ("κατειχετο", "κατείχετο"), ("εἰπε δὲ", "εἶπε δὲ"),
    ("τὴς καρδίας", "τῆς καρδίας"), ("δὲ εἷπε", "δὲ εἶπε"), ("ὑιὸν", "υἱὸν"), ("ἐιναι", "εἶναι"), ("χιλιαρχος", "χιλίαρχος"),
]


def corrected(text):
    for wrong, right in FIXES:
        text = text.replace(wrong, right)
    return re.sub(r"\s*πρ[όὸ]ς [^\s]+ ἐγράφη.*$", "", text)


texts = {}
for key in VERSES:
    book, ref = key.split(" ")
    chapter, verse = ref.split(":")
    url = f"https://biblehub.com/text/{BOOKS[book]}/{chapter}-{verse}.htm"
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    page = urllib.request.urlopen(request, timeout=30).read().decode("utf8", "ignore")
    flat = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "|", page))
    match = re.search(r"Scrivener's Textus Receptus 1894\|+([^|]+)\|", flat)
    if match:
        texts[key] = corrected(match.group(1).strip())
    print(key, texts.get(key, "NOT FOUND")[:60])
    time.sleep(1)

OUT.write_text(json.dumps({"source": "https://biblehub.com/text/ (Scrivener's Textus Receptus 1894)", "verses": texts}, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
print(f"{len(texts)} of {len(VERSES)} verses")
