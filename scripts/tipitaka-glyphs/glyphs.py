"""The Unicode character each symbol-font glyph stands for, and the marker a footnote mark becomes."""
CIRCLED = "⓪①②③④⑤⑥⑦⑧⑨⑩"
NEG = "⓿❶❷❸❹❺❻❼❽❾❿"
CHARS = {
    "Symbol": {0x20: " ", 0x2A: "*", 0x2D: "—", 0x30: "০", 0xA7: "♣", 0xB0: "°", 0xB4: "×", 0xB7: "•", 0xBE: "—", 0xC4: "⊗", 0xD6: "√", 0xDE: "⇒"},
    "Marlett": {0x72: "×"},
    "Webdings": {0x98: "✩"},
    "Wingdings": {0x46: "☞", 0x55: "✝", 0x6C: "●", 0x6E: "■", 0x72: "❒", 0x76: "❖", 0xAE: "✹", 0xAF: "❋", 0xB1: "⌖", 0xB5: "✪", 0xB6: "✰", 0xFC: "✓",
                  **{0x80 + i: c for i, c in enumerate(CIRCLED)}, **{0x8B + i: c for i, c in enumerate(NEG)}},
    "Wingdings 2": {0x3C: "☞", 0x3F: "☛", 0x43: "☞", 0x97: "●", 0xB0: "◈", 0xCF: "×", 0xF5: "✺",
                    **{0x69 + i: c for i, c in enumerate(CIRCLED)}, **{0x74 + i: c for i, c in enumerate(NEG)}},
    "Wingdings 3": {0x5D: "⇨", 0x63: "⇨"},
    "ITC Zapf Dingbats": {0x4A: "✪", 0x4F: "✯", 0x64: "❄", 0x66: "❆", **{0xAC + i: c for i, c in enumerate(CIRCLED[1:])}, **{0xB6 + i: c for i, c in enumerate(NEG[1:])}},
}
DIGITS = "০১২৩৪৫৬৭৮৯"
def char_for(font, code):
    return CHARS.get(font, {}).get(code - 0xF000)
def marker(c):
    for row in (CIRCLED, NEG):
        if c in row:
            n = row.index(c)
            return "".join(DIGITS[int(d)] for d in str(n))
    return c

