"""
Puts back what the Bengali Tipitaka's symbol-font glyphs (U+F020-F0FF in assets/books/Tipitaka/Bengali) stand for.

The printed volumes set note marks, pointers, dashes and ornaments in Wingdings, Symbol, Zapf Dingbats and the like;
the Bijoy conversion passed those through as private-use characters, and the footnotes they head were lost, or their
first line was spliced into the text. From the PDFs this finds each glyph's font and each such note, then rewrites
the source files: a mark with a lost note gets it back as a footnote, a spliced line goes, every other glyph becomes
its Unicode character (glyphs.py).

    python -I run.py <folder of the volumes' PDFs> <bijoy_converter.py> [--write]

Without --write it only checks. Run it on the files as they were before (they hold no glyphs after); the steps'
files go to assets/books/Tipitaka/Bengali/glyphs-work. Then rebuild: node scripts/build-shastra.mts tipitaka.
"""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
args = [a for a in sys.argv[1:] if a != "--write"]
if len(args) != 2:
    sys.exit(__doc__)
steps = [["extract.py", *args], ["notes.py"], ["match.py"], ["plan.py"], ["apply.py", *(["--write"] if "--write" in sys.argv else [])]]
for step in steps:
    print("--", step[0], flush=True)
    subprocess.run([sys.executable, "-I", os.path.join(HERE, step[0]), *step[1:]], check=True)
