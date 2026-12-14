# প্রত্নলিপি's data

প্রত্নলিপি (Pratnalipi), the site's pillar on scripts and type, reads these files.

```
data/lipi/
  hyperglot/
    orthographies.json           the letters of the old languages প্রত্নশাস্ত্র shows, and of Assamese and Manipuri: seed data to check
    design-requirements.json     notes for type designers, by script (ISO 15924), with the languages each is noted for
    opentype-language-tags.json  OpenType's language-system tags, with each one's ISO 639-3 (and 639-1) codes
    script-names.json            script names to ISO 15924 codes
    NOTICE, LICENSE              the credit, and Hyperglot's licence, Apache 2.0
```

`src/lib/scripts/hyperglot.ts` reads them.

## From Hyperglot

The files under `hyperglot/` are taken from [Hyperglot](https://github.com/rosettatype/hyperglot), version 0.8.2, by [Rosetta Type](https://rosettatype.com) and its contributors, under the Apache License 2.0 (`hyperglot/LICENSE`). They were changed, as that licence asks to be said:

- turned from YAML into JSON;
- **orthographies.json**: only 14 languages, from `lib/hyperglot/data`: Akkadian (akk), Sumerian (sux), Egyptian (egy), Mycenaean Greek in Linear B (gmy), Linear A (lab), Avestan (ave), Sanskrit (san), Ancient Greek (grc), Latin (lat), Church Slavic (chu), Geʽez (gez), Hebrew (heb), Assamese (asm), Manipuri (mni). Speaker counts are left out. Sumerian's signs, the same list as Akkadian's (the whole Cuneiform block), are written `<akk>`;
- **design-requirements.json**: the `design_requirements` of every language in `lib/hyperglot/data` whose script the site has a font for, grouped by script, with Latin's and Cyrillic's left out;
- **opentype-language-tags.json**: from `other/opentype-language-tags.yaml`, only the languages written in a script the site has a font for (but Latin's and Cyrillic's modern ones), the historical ones, the site's own, and those with an ISO 639-1 code, which each row gives from `other/iso-639-3.yaml`;
- **script-names.json**: `lib/hyperglot/extra_data/script-names.yaml`, as it is.

Hyperglot has no Coptic, Syriac or Aramaic, and its Bengali (`ben.yaml`) isn't used: it leaves out ড় ঢ় য়, puts the Sanskrit-only ঌ ৠ ৡ ঽ among the letters Bengali can't do without, and gives Bengali Devanagari's currency signs. Its notes for type designers on Bengali script, which Assamese and Manipuri share, are kept.

## The orthographies

Each language has one or more orthographies, in Hyperglot's model:

| Field | Holds |
|---|---|
| `script` | The script's name; `script-names.json` gives its ISO 15924 code |
| `base` | The letters a reader can't do without |
| `auxiliary` | Letters used more rarely: in loanwords, names, older spellings |
| `marks` | Combining marks, written on ◌ |
| `punctuation`, `numerals`, `currency` | Those signs |
| `combinations` | Conjuncts and other sequences, most frequent first |
| `design_requirements` | Notes for type designers, and the characters (`alternates`) they're about |

Lists are characters separated by spaces. `<iso>` stands for that language's list; `<default>` (with a script's name after it, or not) for Hyperglot's defaults, which aren't copied. These are a start, not the pages' data: a script page takes its letters from here only after checking them, and writes its own in Bengali.
