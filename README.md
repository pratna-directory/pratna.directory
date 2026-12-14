# প্রত্ন (Pratna)

প্রত্ন is the name over four pillars, built with Next.js 16, React 19, TypeScript and Tailwind 3: প্রত্নকোষ (Pratnakoṣa, `/kosha`), an etymological dictionary of Bengali and South Asian personal names; প্রত্নশাস্ত্র (Pratnaśāstra, `/shastra`), a library of old texts; প্রত্নক্রম (Pratnakrama, `/krama`), a record of events in Bengal and Bangladesh, closed for now; and প্রত্নলিপি (Pratnalipi), on scripts, still to come, which will take in the Unicode section (a character map, Han character study tools, a cuneiform converter and a text inspector). `docs/pratna-pillars-plan.md` is the plan.

There is no database. Entries are JSON files in `data/`, read by pure TypeScript functions on the server. Redis is used only on the live site, to hold form submissions and admin saves, since the host can't write files.

The site is deployed on Vercel at [pratna.vercel.app](https://pratna.vercel.app).

## What this repository holds

This is the site's full code, published without its data. Everything that runs the site is here: the pages, components, engines, build scripts, tests and docs. What the code reads is not:

- **Entries and corpora:** the dictionary's entries (`data/registers`, `data/satellites`) but two, `data/krama/events` and `data/krama/sources`, `data/today`, `data/shastra-names`, and প্রত্নশাস্ত্র's sources (`assets/`) and build (`content/`).
- **Built data:** `public/unicode` (`npm run unicode`, from `vendor/unicode`), the IPA chart's recordings, and the search index and packed chapters the build makes.

The two entries kept are প্রত্ন (`pratna`), which `/guide` is built around, with its satellites, and মারজান (`marjan`), the README's linking example; its link to মারজানা, not included, is plain text here. The data's shape is all here: `data/templates/` holds the entry template and every field's options, `src/types` the types, and `src/lib/data/checks.ts` the rules. So are the small tables the code imports: `data/languages.json`, `terms.json`, `ui-labels.json`, `unicode-labels.json` and `data/lipi/`. To make the build run, there are stubs: `content/shastra/routes.json` is `{}`, and `data/krama` has its domains, epochs and banned terms but no events. With these, `npm run dev` starts; প্রত্নকোষ shows the two entries, and the other pillars empty lists. The tests that read the data skip without it (`npm test` reports them as skipped).

## Commands

```bash
npm install
npm run dev       # http://localhost:3000 (builds প্রত্নশাস্ত্র's search index first if there's none)
npm test          # stamps changed entries, then runs every test and data check (Node's built-in runner)
npm run stamp     # only dates and versions the entries that changed
npm run lint      # ESLint 9 with Next's rules, across the whole project
npm run build     # production build, after building প্রত্নশাস্ত্র's search index
npm start         # serve the production build
npm run unicode   # rebuild public/unicode from vendor/unicode
npm run shastra   # rebuild content/shastra from assets/books, then the search index
npm run search-index  # rebuild only প্রত্নশাস্ত্র's search index, content-search/, from content/shastra
npm run pack          # compress প্রত্নশাস্ত্র's chapters into content-packed/ for the live site (npm run build does it)
npm run shastra-names # list new names in data/shastra-names, write the files' names into content/shastra, reindex
```

The tests rely on Node running TypeScript natively, so use Node 22.18 or newer. They were last run on Node 26.

## How data reaches the page

```text
data/registers/*.json          stored facts: IPA, evidence, senses, forms
        │
src/lib/data/loader.ts         reads the files
src/lib/data/prepare.ts        drops blank fields and adds computed ones (no file access, so the admin preview uses it too)
        ├── linguistics/phonotactics.ts   skeleton, sonority, sweetness, vibe
        └── linguistics/confidence.ts     score and tier
        │
PratnakoshaEntry               the complete entry every page works with
        │
        ├── src/app/entry/[slug]          entry page (also loads the satellites)
        ├── src/app/entry/[slug]/opengraph-image.ts   link-preview image
        └── src/lib/data/indexer.ts       slim search rows
                    │
            src/components/search/NameSearch.tsx   filters in the browser
```

**The main rule: store evidence, compute judgements.** Anything that can be derived is left out of the JSON, so it can't drift out of date. To change a score, change the evidence or the formula.

## Project map

```text
data/
  registers/[slug].json                    one file per name; the file name must match the slug
  satellites/transliterations/[slug].translit.json
  satellites/translations/[slug].trans.json
  templates/register.template.json         a blank entry; templates/README.md explains every field
  languages.json                           language codes, names in both languages and families
  terms.json                               Bengali names for languages, periods and families
  unicode-labels.json                      every label in the Unicode section, with the guide's descriptions
  krama/                                   প্রত্নক্রম: events/, sources/, epochs, domains and the words it doesn't use; krama/README.md explains them
  today/                                   the homepage's verses and characters of the day, written by scripts/build-today.mts

src/
  types/pratnakosha.ts      every data type; start here
  lib/
    data/
      loader.ts             reads the entry and satellite files (server only)
      prepare.ts, prune.ts  blank fields dropped, computed fields added
      checks.ts             the rules every entry follows; run by npm test and by the admin page as you type
      stamp.ts              dates, versions and content fingerprints
      catalog.ts            the Index and Languages pages, and links between entries
      stages.ts, roots.ts   walking etymology lines with their parts; roots written as letters
      indexer.ts            builds the search index (server only)
    search/                 row types, filter options, matching, Concept themes (runs in the browser)
    linguistics/
      phonotactics.ts       IPA analysis
      confidence.ts         confidence rubric and weights
      paleography.ts        MdC, quadrats, BiDi, Arabic-script rules, TLA links
      gardiner-signs.ts     generated sign table; don't edit by hand
      vibes.ts              vibe labels, kept apart so the browser can use them
    reference/              the language table, abbreviations, Bengali pronunciation key, table checks
    scripts/                script code → CSS class, direction, line height; the scripts with built-in fonts
    fonts/onDemand.ts       Noto families loaded from Google Fonts only when a page needs them
    unicode/                the Unicode section: data loading, search, labels, Han study, the inspector
    krama/                  প্রত্নক্রম: reading data/krama, its checks (run by npm test), dates, the chart's geometry
    og/                     link-preview images: HarfBuzz-shaped text drawn by resvg
    admin/                  the admin page: sign-in, file access, saving through GitHub on the live site
    submissions/            the request and feedback forms: checks, rate limits, Redis, Telegram alerts
    i18n/                   UI labels and the Bengali terms lookup
    seo.ts, site.ts         page metadata; the site's address, name, its four pillars and two faces, licence and payment details
    format.ts               Bengali digits, date formatting
  app/                      routes (below); layout.tsx loads the fonts
  components/
    entry/                  entry page sections; SimpleEntry.tsx is the Simple view
    unicode/                the Unicode section, and the character breakdown and drawer on entry pages
    krama/                  প্রত্নক্রম's lists, chart, source cards and its reading in both languages at once
    admin/                  the entry editor, its etymology cards, preview and language screens
    forms/                  request and feedback forms
    search/                 the pillars' tabs and search, on the homepage and the pillars' pages
    home/                   the homepage's opening, name and the day's row
    pwa/                    service worker setup and the offline page's saved list
    layout/                 Topbar, PillarMenu, Footer, NavLink, TransitionLink, PageShell, usePageFace
    typography/             ScriptText, EgyptianText, RichText
    brand/                  marks.ts and pillar-marks.ts, the geometry of the 古 mark and the logotypes; AncientGlyph, Logotype, LogotypeSerif, FaceLogotype, PillarLogotype, UnicodeLogo, NotFoundArt
    i18n/, theme/           language and theme switches
  styles/typography.css     script rules, colour tokens, language and view switching
  styles/glyph.css          animation for the 古 mark
  fonts/                    self-hosted fonts: Newsreader (patched), the Noto Serif IPA subset, cuneiform (Old Babylonian, and the hands Gilgameš is in), Mongolian;
                            og/ holds the TrueType fonts the preview images are drawn with

public/
  sw.js                     the service worker
  unicode/                  generated Unicode data, loaded page by page; don't edit by hand
  fonts/unicode/            Unifont and Last Resort for the Unicode section's font switcher
  fonts/reader/             the reading pages' font menus' own fonts, a stylesheet per family
  brand/, icons/            the mark and logotype as files; app icons

scripts/
  stamp-entries.mts             npm run stamp
  build-shastra.mts             npm run shastra: content/shastra from assets/books
  build-search.mts              npm run search-index: content-search/ from content/shastra
  pack-shastra.mts              npm run pack: content-packed/ from content/shastra
  build-unicode.mts             npm run unicode: public/unicode from vendor/unicode
  build-unicode-fonts.py        public/fonts/unicode from vendor/fonts
  build-reader-fonts.py         public/fonts/reader from assets/fonts (--report: how much of the texts' Roman and Greek each shows whole)
  patch-newsreader.py           src/fonts/newsreader-*.woff2: Newsreader with the letters and marks it lacks
  make-app-icons.mjs            the app icons, from the glyph
  fetch-ipa-font.js             regenerates src/fonts/noto-serif-ipa.woff2
  generate-gardiner-signs.py    regenerates gardiner-signs.ts

vendor/                     the sources the scripts build from: Unicode data, Unifont, Last Resort

content/shastra/[work]/     প্রত্নশাস্ত্র: work.json (titles, versions, contents) and chapters/*.json (aligned segments).
                            Kept outside data/; the live site reads the chapters packed, from content-packed/
content/shastra/routes.json every chapter address, for src/proxy.ts
content-search/             প্রত্নশাস্ত্র's search index, one .json (chapters, versions) and .tsv.br (folded passages,
                            Brotli) per work. Built, never committed; only the search's function bundles it
content-packed/             প্রত্নশাস্ত্র's chapters, Brotli-compressed (<work>/<ref>.json.br). Built by npm run build,
                            never committed; only the chapter pages' and excerpts' functions bundle it
```

## Data model

### Register files

`data/templates/README.md` lists every field, the options for each and the special formats. In brief:

| Field | Holds |
|---|---|
| `slug`, `status`, `published` | The URL key, an editorial status, and whether readers can see it. `"published": false` hides an entry everywhere |
| `editorial` | Dates, version and content fingerprint, filled in by `npm run stamp`, plus the editor's notes on sources |
| `headword` | Bengali, Latin and source forms; part of speech; where it goes in a name; gender use; spellings, misspellings and names it's confused with |
| `phonetics` | **Only** `ipa` and `stress`, for `target` (Bengali) and `source` |
| `semantics` | Domain, categories and tags; their words sort a name into the Concept filter's themes |
| `definitions` | `bn` and `en` senses, each with a cultural note |
| `attestations` | Quoted sources, with translations and a citation; one can be marked the earliest. `source.shastra` links the citation to the passage in প্রত্নশাস্ত্র (`rigveda/1/123#4`) |
| `convergence_type`, `editorial_verdict` | One origin or several, which one is primary, and a summary |
| `etymological_trajectories` | Each possible origin: its evidence, root and stages |
| `sound_alikes` | Real words that sound like the name but aren't related to it, each with its own history as a tree |
| `pseudo_etymology` | False etymologies: the claim, the verdict, and the descent the claim imagines as a tree |
| `cognate_families`, `cognates_and_parallels` | Related words, grouped by the word they share; a cognate can name a future entry |
| `notable_entities` | Known bearers |

### Added when an entry is loaded

| Computed field | From |
|---|---|
| `phonetics.target` / `source`: `skeleton`, `syllable_count`, `coda_types`, `terminal_sound` | Each IPA string |
| `phonetics.metrics`: sonority, sweetness, open-syllable ratio | Target IPA |
| `phonetics.vibe_preset` | Target IPA |
| `trajectory.confidence.score` and `tier` | `criteria` and `consensus_level` |

`StoredEntry` is the shape on disk and `PratnakoshaEntry` is the shape after loading. Both are in `src/types/pratnakosha.ts`.

### Two languages

- Paired text uses `{ "en": "...", "bn": "..." }`.
- Proper names and single strings use a sibling field: `title` and `title_bn`, `gloss` and `gloss_bn`, `meaning` and `meaning_bn`, `note` and `note_bn`.
- Bengali mode shows the Bengali, or the English when there is none. The checks warn about a missing Bengali twin in stage glosses, gender notes, variant notes, attestation comments, hieroglyph notes and cognate meanings, and the tests require them in every entry.
- Language names come from `data/terms.json` and `data/languages.json`; a name not listed falls back to English. The admin page's Languages screen edits both and lists the names still missing.

### Satellites

Both are optional and shown on entry pages only. A satellite appears if its file exists; `has_satellites` isn't read.

## The engines

### Phonotactics: `phonotactics.ts`

The pipeline is IPA → phonemes → syllables → metrics.

- **Skeleton:** handles aspirates, affricates, diphthongs, syllabic consonants, geminates and tone letters. It also works out syllables when no breaks are written.
- **Sonority:** the mean rank of a name's phonemes × 10. Ranks run from open vowels (10) down to plosives (1).
- **Sweetness:** 60% sonority + 40% open-syllable ratio, −8 per heavy coda, −6 per harsh geminate, clamped to 0–100.
- **Vibe**, checked in this order:
  1. `soft_flowing`: all syllables open, sweetness above 78, at least half the consonants sonorant
  2. `melodic_crisp_finish`: only the last syllable closes, on one stop or nasal
  3. `grand_resonant`: 3 or more syllables
  4. `crisp_modern`: everything else

The tuning values are named constants at the point of use.

### Confidence: `confidence.ts`

The score is the sum of these points:

| Evidence | Points |
|---|---|
| Phonology: regular / conditioned / irregular / ad hoc | 35 / 28 / 10 / 0 |
| Attestation: inscription / classical text / reconstructed / unattested | 30 / 26 / 12 / 0 |
| Morphology: standard / analogical / corrupted | 15 / 9 / 3 |
| Consensus: unanimous / majority / competing / rejected | 15 / 10 / 3 / 0 |
| Precedent as a name | 5 |

A rejected etymology is capped at 14.

| Tier | Score |
|---|---|
| Established | 90–100 |
| Probable | 70–89 |
| Conjectural | 40–69 |
| Disputed | 15–39 |
| Spurious | 0–14 |

The Methodology page reads these tables directly, so it stays in step with the code. A trajectory's `caveat` serves as its notes.

### Paleography: `paleography.ts`

- **MdC:** `parseMdc` builds a tree, which becomes Unicode format controls (`mdcToUnicodeQuadrats`) and block layouts (`mdcToQuadratLayout`). `*` binds tighter than `:`.
- **Word layouts:** `EGYPTIAN_WORD_LAYOUTS` maps a linear sign string to its MdC, and `ScriptText` uses it automatically. Words not listed stay linear. Tests confirm each layout has exactly its key's signs.
- **Arabic script:** `fa`, `ur` or `Aran` gets Nastaʿlīq (Gulzar); otherwise `ar` or `Arab` gets Naskh (Amiri).
- **Direction:** `formatBidiChain` isolates each step of a plain-text chain. `RichText` isolates right-to-left runs in prose and sets IPA in its font.

### Search: `indexer.ts` and `search/index.ts`

`getSearchIndex()` builds one row per published entry from the registers alone. It's cached in production and rebuilt on each request in development. The rows go to the browser, where `filterRows` does the matching.

`foldText` removes Latin diacritics and punctuation, so `*sarrat` finds `*śarrat-`. It never strips Bengali vowel signs. Name matches rank above gloss matches, and spellings in `variants`, `common_misspellings` and `latin_spellings` find the entry too.

Filter state lives in the URL: `q`, `concept`, `sound`, `gender`, `browse`.

### Data checks: `checks.ts`

One set of rules, used in two places: `npm test` runs them on every entry, and the admin page runs them as you type and again before saving. Errors block a save; warnings don't. They cover required fields, Bengali-only spellings, language and script codes (each script needs a font), links to other entries, attestations' links into প্রত্নশাস্ত্র (their form as you type; that the chapter and verse exist on saving and in `npm test`, which read the built chapters), abbreviations that the Abbreviations page doesn't list, at most one earliest attestation, compounds, and missing Bengali twins. A test also fails if the template falls behind the fields the entries use.

### Stamping: `stamp.ts`

`npm run stamp`, which `npm test` runs first, takes a fingerprint of each entry and its satellites, ignoring layout, key order and blank fields. When it changes, the entry's `updated_at` moves to now and its version goes up by one in the last place, once per day with edits. A new entry gets its `created_at` and version 1.0.0. Only the editorial block is rewritten, so the rest of the file keeps its layout.

### Link previews: `src/lib/og`

The site and each entry have a 1200 × 630 preview image. An entry's card shows its name, source form and language, the line of descent and its confidence, but not its meanings. প্রত্নশাস্ত্র has its own, the glyph and its logotype (`src/app/shastra/opengraph-image.ts`); each of its works one like an entry's, with its names, author, date, shelves and counts, which its chapters share (`src/app/og/shastra/[work]/route.ts`, named in the pages' metadata by `shastraOpenGraph`: an image file beside the work's page can't be, as the chapters' catch-all route takes its address). The Unicode section's card names it and its parts (`src/app/unicode/opengraph-image.ts`), without the Unicode logo, which is the Consortium's mark. Satori and resvg can't shape Bengali, so the text is shaped by HarfBuzz into outlines first and resvg only draws paths. The fonts are the TrueType files in `src/fonts/og`. The images are built with the static pages.

## Routes

| Route | Rendering | Content |
|---|---|---|
| `/` | Per request | The homepage: প্রত্ন, the four pillars' tabs and search on the first screen, then the day's row: the date in the Bengali, Gregorian, Hebrew and Hijri calendars, and a pick from each pillar (Dhaka's day). A search in প্রত্নকোষ's bar goes on at `/kosha`; old `/?q=...` addresses redirect there |
| `/entry/[slug]` | Static at build | Both views of a published entry; any other slug is a 404 |
| (not found) | Static | `not-found.tsx`: the tilted 古 and, in a random order that shows a device all three before any comes again (`NotFoundArt`, `pickRoundRemembered`), হট্টিমা টিম্ টিম্, a duck on the water drawn in layers (`public/brand/duck`: the bird bobs while three strokes of water drift sideways; still under reduced motion), or Lilith with a forked staff, each a mask in the text's colour |
| `/kosha` | Per request | প্রত্নকোষ's own page: its search, so `/kosha?q=...` arrives with results in the HTML, and with nothing searched, names in Bengali alphabetical order, plus indexes by root and language of origin. `/browse` redirects here |
| `/guide` | Static | Guide to entries, using real entry components on real data, and the Unicode terms |
| `/abbreviations` | Static | Symbols, abbreviations and language codes, from `reference/abbreviations.ts` and `data/languages.json` |
| `/pronunciation` | Static | ISO 15919 and IPA key for Bengali, from `reference/bengali-key.ts` |
| `/languages` | Static | Every language at a stage of an accepted etymology |
| `/revisions` | Static | Each entry's version and dates; there's no log of individual changes |
| `/methodology` | Static | The confidence scale, read from `confidence.ts` |
| `/lipi` | Static | প্রত্নলিপি's own page: its name, the pillars' tabs and its search at the top, as on `/kosha` and `/shastra`, then its tools as cards (`LipiTools`): the Unicode map (the UNi mark), Han characters (the character 古 the site's mark was drawn from), cuneiform (𒌌) and Bijoy ⇄ Unicode (প্রত্ন as Bijoy stores it, `cÖZœ`). The লিপি tab and the top bar's menu lead here |
| `/lipi/han` | Static | Han characters by radical and stroke count, with study lists (HSK, TOCFL, Jōyō, JLPT), flash cards and stroke order |
| `/lipi/cuneiform` | Static | Transliteration to cuneiform and cuneiform to transliteration, sign by sign, each sign's other readings or signs to choose from (cuneiform read by its neighbours, each reading with its probability, or each sign alone), in the hands' fonts; `?text=`, `dir=from`, `lang=sux`, `hand=` fill it in |
| `/lipi/bijoy` | Static | Bijoy (SutonnyMJ and the other MJ fonts) to Unicode Bengali and back, in the browser (`src/lib/bijoy/bijoy.ts`, from the MJcdi engine on syzarn.github.io): it goes by whether the text has Bengali letters, or is told which way. Unicode → Bijoy round-trips every word of the site's Bengali that Bijoy can write, each conjunct as its glyph where Bijoy has one. Both boxes can show their text in Ananda Computers' Sutonny fonts (`public/fonts/sutonny`: SutonnyMJ for Bijoy, SutonnyOMJ for Unicode; an installed copy is used first) or plainly. The three moved here from `/unicode/rsindex`, `/unicode/cuneify` and `/unicode/bijoy`, which redirect, with their queries |
| `/unicode` | Static | The character map: every Unicode block, searchable by name, code point or pasted text (`?text=`) |
| `/unicode/[cp]` | Per request | The map open at one character, such as `/unicode/U+0985`, with everything known about it |
| `/unicode/inspect` | Static | Paste text to see every character in it, invisible ones included; `?text=` fills it in |
| `/unicode/credits` | Static | Where the Unicode data and fonts come from, and their licences |
| `/request` | Per request | প্রত্নকোষ's paid requests for a new name: `?name=` prefills the name |
| `/feedback` | Static | Free feedback about প্রত্ন as a whole or one pillar (chosen in the form): general or a question. Only the pop-up can tie a message to an entry or a page |
| `/offline` | Static | Shown by the service worker for a page that was never opened; lists the saved ones |
| `/koSAdhyakSa` | Per request | The admin page (capitals matter). Not linked, not indexed, and behind a password |
| `/glyph` | Static | Review sheet for the mark; not linked or indexed |
| `/shastra` | Static | প্রত্নশাস্ত্র, old texts with their translations side by side. Unlisted while it's tested: noindex, not in the nav or sitemap |
| `/shastra/[work]` | Static | A work's titles, versions with their sources and licences, and contents |
| `/shastra/[work]/[...ref]` | On first visit, then kept | One chapter, such as `/1/1`, with the chosen versions aligned paragraph by paragraph, or verse by verse; `#p2` links to paragraph or verse 2 |
| `/shastra/search` | Static, results fetched | প্রত্নশাস্ত্র's search: `?q=` with words, "phrases", -words and slash codes |
| `/api/shastra/search` | Per request | `GET ?q=&offset=`: matching passages, 30 at a time, with counts by work |
| `/api/shastra/snippets` | Per request | `POST {q, items}`: each match's words around it, from the chapter, for the results |
| `/krama` | Dynamic | প্রত্নক্রম, the register of Bengal and Bangladesh: every event by epoch and year, a filter by words and domain, and the events on today's date. Closed for now (`KRAMA_OPEN` in `src/lib/site.ts`): every `/krama` page shows a red under-construction page (`UnderConstruction`), except to someone signed in to the admin page, which is why these pages are dynamic. `/krama` itself has the pillars' name, tabs and bar at the top, as `/kosha` has, and under them, in place of the bar, the notice in the site's colours. Noindex and not in the sitemap; the footer links to it |
| `/krama/event/[id]` | Dynamic | One event: its record, outcomes, contested figures, verbatim excerpt, sources and citation, with a switch to read both languages at once. Its English title, alone, is in প্রত্নক্রম's own face, Instrument Serif |
| `/krama/timeline` | Dynamic | The events on a deep-time chart, in their domains' lanes, each epoch at its own scale |
| `/krama/sources`, `/krama/source/[id]` | Dynamic | The sources by kind, and one source with the events that cite it |
| `/krama/epoch/[id]`, `/krama/domain/[id]`, `/krama/tag/[tag]` | Dynamic | The events of an epoch, a domain or a tag |

**Chapters on first visit:** the epics and the Vedas have about 5,800 chapters, which built ahead made every deployment some 300 MB larger, so a chapter is rendered the first time it's opened and kept after. `src/proxy.ts` (Next.js's middleware) checks each chapter address against `content/shastra/routes.json` first and answers an unknown one with a 404, since otherwise the site's loading screen would answer it with 200 and the empty page would be kept. A work's contents draw each book's chapter numbers only once that book is opened.

**প্রত্নশাস্ত্র's works.** The contents page (/shastra) groups the works by tradition (বৈদিক ও হিন্দু, বৌদ্ধ, ইহুদি-খ্রিস্টান for the Bible and its versions, ইহুদি for the Dead Sea Scrolls and the rabbinic works, ফারসি সাহিত্য for the Persian poets, and so on), by age (`?view=age`) or by the original's language (`?view=language`), from a map by slug in `src/lib/shastra/catalogue.ts` (a test fails when a listed work has none). Under each heading, shelves and works keep the order below. A row of buttons jumps to each heading and marks the one being read (it sticks under the header on a phone), and a filter box narrows the cards by name in any script, without diacritics (ঋগ্বেদ, ṛgveda, rigveda). The Vedas, the two Talmuds, the Avesta, Gilgameš, and the Bible's ancient texts and versions (the Tanakh, the Samaritan Pentateuch, the Septuagint, the Targums, the Peshitta, the Vulgate, the Geʿez Bible with a romanised layer) stand on shelves (`shelf` and `shelfTitle` in work.json, set by `shelveVedas`, `TALMUD_SHELF`, `AVESTA_SHELF`, `GILGAMESH_SHELF` and `HEBREW_BIBLE_SHELF`; each version is a work of its own beside the Tanakh, not a column of it, since their books, order and numbering differ; every chapter links to the Tanakh's (or the Septuagint's, or the New Testament's) for the same passage, and `linkBack` gives those the links the other way; the Avesta's books are Geldner's text in the Avestan script and in transcription, with Cantera's and the English; see docs/shastra-notes.md. The Avesta has no name in Avestan: its shelf shows its Middle Persian name, abestāg, in Inscriptional Pahlavi letters, 𐭠𐭯𐭮𐭲𐭠𐭪). A top shelf of shelves (বেদ) only keeps them together, without a heading, which would seem to hold the works after it too; the shelves under it (ঋগ্বেদ, যজুর্বেদ and its Black and White) have headings and are set in from the left with a line, and so does a top shelf of works (তালমুদ; শা নগ্‌বা ঈমুরু, the Standard Babylonian epic's own title, over Gilgameš's versions: the Sumerian poems of Bilgames, the Old Babylonian, Middle Babylonian and Standard Babylonian versions and two Neo-Assyrian fragments, from eBL and ETCSL, with cuneiform made in the build by Cuneify and shown in fonts of the manuscripts' hands; see docs/shastra-notes.md). Enūma eliš, built the same way from eBL's edition with Foster's English and King's of 1902, stands on its own. Nāgārjuna's six works (GRETIL's editions lined up by their Sanskrit, `NAGARJUNA_SHELF`) are on a shelf of their own; the Buddhist Sanskrit texts (BuddhaNexus's segmented DSBC and GRETIL e-texts, 606 of them, named and grouped by DharmaNexus's catalogue, `buildBuddhistSanskrit`) are built as one work but unlisted (`unlisted` in work.json: no page, contents entry, search index or packed chapters) until better sources are found; three works of Mesopotamian wisdom (the Babylonian Theodicy and the Dialogue of Pessimism from eBL, A Man and His God from ETCSL) stand each on its own. The Caryāpada stands on its own: Shastri's edition from Bengali Wikisource, a row to each couplet, with the Bengali explanation, Munidatta's Sanskrit commentary and the footnotes after each song, set apart in a box and chosen from menus of their own (`comments` on a version), not in the columns; the lost songs and lines (23's end, 24, 25, 48) in Prabodh Chandra Bagchi's Sanskrit reconstruction from the Tibetan, with a Bengali rendering, from চর্যাগীতি পরিক্রমা's appendix (`data/caryapada-reconstructions.json`); and the whole of that book's text, Nirmal Das's reading of each song as a column, his meaning and inner meaning as a commentary, his variants and notes on the readings with his reading (`readParikrama`; notes have no menu, but show with the texts whose marks they explain, `annotates`); Atindra Majumdar's চর্যাপদ the same way (`readAtindra`); and two modern Bengali verse translations as columns, Jyotirmoy Nandy's and Subrata Augustine Gomes's (`readNandy`, `readGomes`), and the songs' Tibetan translation from the Derge Tengyur (`readTengyur`), with a Bengali-script layer by Aksharamukha's Tibetan rules (`tibetanTo`); where Nandy has none, the site editor's translation in his manner shows in his column, noted (`data/caryapada-editor-translation.json`, and `standIn.always`). Classical Persian poetry, from Ganjoor's open export, is a work for each poet (Rudaki, the Shahnameh, Naser Khosrow, Khayyam's rubāʿīs, Rumi, Saadi, Hafez, Jami's Haft Awrang), in Nastaʿlīq, a couplet to a row with its two hemistichs on two lines, under ফারসি সাহিত্য; the Dead Sea Scrolls are one work under ইহুদি, Abegg's transcription from the ETCBC's Text-Fabric files, a scroll to a chapter and a line to a row, its restorations faded in brackets, its biblical scrolls linked both ways with the Tanakh. Neither has a translation yet (`buildPersian`, `buildDeadSeaScrolls`; see docs/shastra-notes.md). Works under such a heading go by their name there (তৈত্তিরীয় সংহিতা), the rest by their own titles, each with its original title in its script; breadcrumbs name every shelf. The Vedas are the four in their traditional order, the Yajurveda parted into Black and White, and each work a recension there. Ṛgveda: the Śākala saṃhitā with its accents and its padapāṭha (the source's ten verses at 1.191.17–26 are khila, so they're left out there), followed by its khila (Scheftelowitz, unaccented, its words written apart as the source divides them). Black Yajurveda: Taittirīya, Maitrāyaṇī, Kāṭhaka, Kapiṣṭhala-Kaṭha. White Yajurveda: the Vājasaneyi in its Mādhyandina and Kāṇva recensions. Sāmaveda: Kauthuma (no digital text of the Jaiminīya has been found; the shelf says so). Atharvaveda: Śaunaka, and Paippalāda (Bhattacharya, unaccented). All are accented where their sources are. Jewish scripture holds the Tanakh: the Hebrew with vowels (Leningrad Codex) beside JPS's Gender-Sensitive English of 2023 with its notes, and in the columns' menus the Hebrew with cantillation, without marks, and as Miqra according to the Masorah (after the Aleppo Codex, with its paragraph signs and ketiv/qere), and JPS's translations of 1985 and 1917. And the Mishnah: its six orders as the contents' headings, its 63 tractates in the order of printed editions with their names in Bengali letters, cited m. Berakhot 1:1; the vocalised received text (Torat Emet) beside Joshua Kulp's English, and in the menus the Kaufmann manuscript (its own numbering kept as small raised letters) and the Vilna edition of 1913. And the Mishneh Torah: its introduction and fourteen books as headings, in Maimonides' order, its 88 sets of laws with Bengali names, cited MT Blessings 1:1; Torat Emet's vocalised Hebrew (which numbers the laws as Touger does; Wikisource's where it lacks a set) beside Eliyahu Touger's English with its notes, and in the menus Wikisource's Hebrew and the translations of Sefaria's community, Hyamson and Birnbaum. The lists of commandments, without chapters, are one chapter each. A section can carry its name in the original's script (`original`, from its first chapter's heading by `withOriginals`), which the contents show beside its Bengali and English names: the Tanakh's books (בראשית), the Mishnah's tractates and the Mishneh Torah's sets of laws in Hebrew, the New Testament's books in Greek (ΚΑΤΑ ΜΑΘΘΑΙΟΝ, also under each chapter's heading). Its 39 books are in the Tanakh's own order, under the headings Torah, Neviʾim and Ketuvim (`group` on a section), named as the Bengali Bible names them and cited as in English (Gen 1:1); `sefariaVerse` moves Sefaria's inline footnotes to the end of their verse and turns small capitals (L<small>ORD</small>) into capitals. The Tipiṭaka is in Pali, on SuttaCentral's structure: the Mahāsaṅgīti text (bilara-data, `scripts/suttacentral.mts`), its books under the Vinaya, Sutta and Abhidhamma piṭakas, a chapter to each sutta or rule (or run of short suttas) under its vagga, saṃyutta or nipāta, addressed and cited by SuttaCentral's numbers (/shastra/tipitaka/sn/12/15, SN 12.15:2). Sri Lanka's Buddha Jayanti edition (GRETIL; `readBjtTipitaka` parses it at its own headings, as before) and the PTS edition are columns beside it, lined up with its paragraphs word by word; the three are editions of one recension, not recensions apart. A Bengali translation, পবিত্র ত্রিপিটক, stands beside the Pali by default, lined up afresh with its rows on the volumes' paragraph numbers, the suttas' titles and the names in them (`scripts/tipitaka-bn.mts`; see docs/shastra-notes.md); the Dhammasaṅgaṇī's Bengali was lost in conversion, the Pātimokkha's rules are taken from the Vibhaṅga's translation (`bengaliPatimokkha`), and the Jātaka's verses from Ishanchandra Ghosh's stories, which stand in the commentary menu, told before the verses they lead to (`bengaliJataka`). A work of over a thousand chapters doesn't send its books' chapter lists with its contents page: each is fetched as its book is opened, from a static file per section (`/api/shastra/contents/[work]/[section]`, `contentsList`). `paliBlocks` drops GRETIL's notice, the PTS and BJT page references, the variant readings below a line of dashes, note numbers stuck to words and the typist's notes comparing editions; some variant notes outside those blocks remain. The Pali is stored romanised (`romanized` on the version, a third the size of Devanagari) and the reader turns it into Devanagari (`romanToDeva`) and on into Bengali script, Devanagari or IAST, like the Sanskrit. The other works stand on their own, in the order they were written (`period`): the Critical Editions of the Rāmāyaṇa and of the Mahābhārata, followed by its khila the Harivaṃśa, the New Testament in Greek (SBLGNT, with the Bengali Bible's book names; the signs pointing into its apparatus, which isn't included, are dropped), the Quran (Uthmani Arabic beside Saheeh International's English with its notes; the modern-spelling Arabic, Pickthall and Yusuf Ali can be switched on; the bismillah inside the Arabic's first āyah is set apart as an unnumbered line, as printed copies do; the qirāʾāt are in the menus too: the King Fahd Complex's eight riwāyāt, each laid on Ḥafṣ's āyahs with its own āyah numbers and in its own font (`riwayatOnHafs`, `HANDS`), nquran.com's notes on the ten readings, and Corpus Coranicum's variants, from `assets/books/Qiraat`, kept out of git), and the Guide for the Perplexed (Judeo-Arabic, Hebrew, English). The hadith stand on a shelf of their own, in two: the Sunni collections (the Muwaṭṭaʾ, the six books and an-Nawawī's Forty, from hadith-api: Arabic, Bengali and the English sunnah.com gives, a page per kitāb, numbered through the book, with modern scholars' grades and sunnah.com's bāb headings; and ad-Dārimī, al-Adab al-Mufrad, ash-Shamāʾil, Riyāḍ aṣ-Ṣāliḥīn, Mishkāt al-Maṣābīḥ and Bulūgh al-Marām, from sunnah.com's pages; and the Musnad of Aḥmad, the Arabic only, a hundred to a page) and the Shia collections (the Four Books, al-Kāfī, al-Faqīh, Tahdhīb, al-Istibṣār, from ThaqalaynData: a page per bāb, cited by its path, English where it has a human translation; and Nahj al-Balāgha, its sermons, letters and sayings numbered as printed); their sources are in `assets/books/Hadith`, kept out of git, and the kitābs' names in `data/hadith-titles.json`. Shelf names are Bengali words and write ব; the works' Sanskrit titles keep ৱ. The Atharvaveda, Harivaṃśa and khila come from GRETIL in IAST and are turned into Devanagari when built (`src/lib/shastra/iast.ts`), the Atharvaveda's accents into the Ṛgveda's marks; that conversion takes the whole accented Ṛgveda to IAST and back unchanged but for 26 verses, all spacing or a hiatus IAST can't tell from a diphthong. A chapter can carry its own citation prefix (`cite`), as the Sāmaveda's SV 1.194 and the Harivaṃśa's HV 46.12 need, and a work of one level, such as the Yajurveda's forty adhyāyas, lives at `/shastra/[work]/1`. The Maitrāyaṇī, Kāṭhaka and Kapiṣṭhala-Kaṭha come from TITUS, in IAST with ʰ for aspiration: the build reads TITUS's level markers (Kanda, Prapathaka, Anuvaka, Pada…) and drops its apparatus (footnotes, cross-references, quotation marks, page footers), and prints any character left over, so new apparatus shows up. Where a saṃhitā's manuscripts have no accents (the Kapiṣṭhala-Kaṭha, parts of the Kāṭhaka), a stretch with no marks is left unaccented in every script, rather than read as all udātta. Vaidhika Dharma's texts keep their own dandas; only the epics' verse lines get one added.

**Texts inside a work:** a work can name texts of their own inside it (`inner` in work.json, `within` on their chapters). The Mahābhārata names the Bhagavad Gītā (Bhīṣmaparvan 23–40, with the received text's chapter names): the library and the work page link straight to it, its chapters are drawn in the accent colour in the contents with a legend, and each of its pages opens with a band naming it as the Gītā's chapter.

**Khila:** a work can carry khila after its own text (`khila` in work.json, added by `appendKhila` in the build): the Mahābhārata the Harivaṃśa (sections hv1–hv3, `/shastra/mahabharata/hv2/46`, cited HV 46.12), the Ṛgveda its khila (sections kh1–kh5, `/shastra/rigveda/kh2/6`, cited Kh 2.6.1). Each comes from its own edition, so it's its own version, and a chapter shows only the versions it has. The library, the work page (in its contents, set apart under a dashed line with a খিল label) and each khila chapter (a band) mark them. Their old addresses as works of their own redirect there (next.config.ts). A citation prefix can be bilingual (`cite`), as these need; ending in a colon, it takes the number straight after (`2:` gives the Quran's 2:255, `Matt 5:` Matt 5:3). **The reader's columns:** a column for each version not set to start hidden (`hidden`), and where a chapter has no such version of a kind, the first of that kind it has; the original first. Each column has a menu of its kind's versions: the original text (any version in the original's language, so a padapāṭha or another spelling) or translations. The reader can add columns, whose menus offer every version under those two headings, and remove them; a version shown in one column is greyed out in the others. The columns are remembered per work in the browser. Native menus can't switch language, so each column has a Bengali one and an English one, and the language switch shows one. The script classes make right-to-left scripts inline-block, to sit inside Bengali in entries, so the reader sets its paragraphs back to block, and they start from the right. A chapter can show its own name in its original language under its heading (`heading`, as each sūra's). The build clears content/shastra first, so a work that's dropped or moved leaves nothing behind; a dev server running meanwhile may cache the moment routes.json was missing, and needs a restart. content/shastra (about 195 MB of chapters) is plain JSON in the repository; `npm run build` packs the chapters with Brotli into content-packed/ (about 46 MB, `scripts/pack-shastra.mts`), and the live site reads those (`src/lib/shastra/packed.ts`, about 1.5 ms to unpack a chapter, once, when its page is first rendered), while `npm run dev` reads the plain files. The chapters' function is about 94 MB with its code, with both Talmuds, of the 250 MB Vercel allows. The live build is `npm run build` (the search index, then `next build`) and reads only content/shastra, so assets/books (the sources, over a gigabyte) isn't needed to deploy. The Sanskrit is stored in Devanagari and shown in Bengali script by default, or in Devanagari or IAST (`src/lib/shastra/indic.ts`). In Bengali, व is ৱ, which Tiro Bangla draws as the usual ব-ফলা inside a conjunct; readers can also choose ৱ with ব-ফলা in conjuncts (a real ba-ফলা then gets a ZWNJ), or ব everywhere, or the reverse convention some Sanskrit printing uses: ব for va and U+11DF1 BENGALI LETTER ALTERNATE BARGIYA BA (Unicode 18.0) for ba. No font has that letter yet, so its button shows ৰ and the reader shows a notice when it's chosen. Ta with a hasanta is ৎ unless the next letter is one ta joins with (ত থ ন ম য র ল ব ৱ), as Aksharamukha writes it, and य is য় after a vowel but not after an anusvara. The Vedic accent marks ॒ and ॑ are kept in Bengali and Devanagari. In IAST they're read back into the accents themselves, an acute on the udātta and a grave on an independent svarita (`vedicAccents`), and in a padapāṭha ऽ becomes a hyphen. The Sāmaveda marks its accents with numerals above the syllable (Devanagari Extended); Bengali fonts lack them, so in Bengali script they're set as superscript Bengali figures after the syllable (`<sup>`, the one tag the reader adds itself), and in IAST as superscript figures. The Yajurveda's anusvāra sign ᳪ (gomukha) is kept, and is ṃ in IAST. The Taittirīya's long svarita ᳚ is kept in Devanagari and read as a svarita in IAST, but shown as the plain svarita stroke in Bengali script: Bengali fonts lack it, and the browser would draw the whole syllable in another font. Against VedaWeb's van Nooten–Holland text, only 40 of 10,552 verses come out with more acutes, all from that edition's metrical restorations or slips in the source.

**প্রত্নশাস্ত্র's search** (`src/lib/shastra/search-*.ts`, `fold.ts`). Every passage of every version of every work is in the index, folded: marks, case and punctuation dropped (Hebrew points and cantillation, Greek accents, Arabic harakat), final ς as σ, ٱ as ا. Sanskrit and Pali are folded through IAST with v as b, so a query in Bengali script (turned into Devanagari letter for letter, `bengaliToDeva`), Devanagari or Roman letters finds the same text, accents or not. A passage matches when it has every word of the query (inside a word, unless `/word`), every "phrase" as it stands, and none of the -words; results are passages, in the library's order and each work's reading order, the versions they matched in listed under each. Slash codes narrow it (`search-codes.ts`, also shown on the search page): a book (`/rv`, `/mbh`, `/tanakh`, `/tipitaka`, `/quran`…), a group (`/veda`, `/yv`, `/kyv`, `/syv`, `/av`, `/itihasa`, `/jewish`), a part of a book by its section id after a dot (`/mbh.6`, `/tanakh.gen`, `/tipitaka.dn`, `/mishnah.berakhot`), a text inside a book or a khila (`/gita`, `/hv`, `/rvkh`), a language (`/sa`, `/pi`, `/he`, `/ar`, `/jrb`, `/grc`, `/en`), the original or the translations (`/orig`, `/trans`), whole words (`/word`). Several codes of one kind search any of them. Unknown codes are named back. The search bar (`ShastraSearchBar`) suggests the codes as one types a slash, a book's parts too on the search page; it stands on the library page, and on each book's page starting with that book's code. Results show the words around the first match from the chapter itself (the excerpts' function), with matches underlined, Sanskrit and Pali in the script and ৱ chosen in the reader. **Size:** the index is built, not committed (`content-search/`, its passages Brotli-packed: about 24 MB, 131 MB unpacked); next.config.ts sends it to the search's function alone (about 28 MB with its code) and the packed chapters to the chapters' and excerpts' functions (about 54 and 49 MB), each well under Vercel's 250 MB. The works' descriptions (`content/shastra/*/work.json`, 7.5 MB) go to those and to every function under `/shastra`: the contents page reads `?view=`, so it runs on request, and without them it found no works once deployed and showed its shelves empty. The texts' folders are named as the code runs (`runtimePath`), so the build's tracing doesn't send them to every page that imports the loaders, and next.config.ts alone decides which function gets which. The include keys there match any route containing them, so the chapters' key names its route exactly (`/shastra/\[work\]/\[...ref\]`); a looser `/shastra/**` would send the chapters to the search too. The search reads only the index, never content/shastra, for the same reason. The index loads per work on first use (unpacking all of it takes about a third of a second, the Tipiṭaka's 0.06 s) and stays in memory; a search across everything takes about half a second once loaded.

**Chinese works.** The Daodejing (`buildDaodejing`): the received 81-chapter text from the Thesaurus Linguae Sericae (Kanripo KR5c0057) beside Legge's English of 1891, in its two parts (Daojing 1–37, Dejing 38–81), a page each with a row per chapter, cited by chapter. They stand with the other works by date, on no shelf. Chinese text uses the on-demand Noto Serif TC (`src/lib/fonts/onDemand.ts`), loaded when a page first shows it; search matches characters as typed, so a query in simplified characters won't find the traditional text until a conversion table is added. The Analects (`buildAnalects`): Kanripo's text in the standard division (KR1h0004, chapters marked 1.1, 1.2…), one page per book, beside Legge's English. Legge divides about half the books differently, so `alignChapters` lines his chapters up with the standard ones (an alignment in order, on lengths, joins and splits, and whether both open with 子曰 / The Master said): where he joins standard chapters they share a row (10.8–11), where he splits one its row holds both, and the build prints every such row (16 of them: in books 5, 6, 7, 9, 10, 11, 14, 15; book 10 has most). The Mengzi (`buildMengzi`): Legge's Chinese and English as Wikisource pairs them, block by block, in its 14 parts (1A–7B); the rows are numbered by the canonical chapter and Legge's paragraph (1A.7.4, the turns of a dialogue within one paragraph lettered, 1A.7.3a), from his 1875 edition, which marks both and is matched to the rows word by word (`mengziNumbers`). The Zhuangzi (in its Inner, Outer and Miscellaneous chapters) and the Liezi (`buildChineseOnly`: TLS's text, a page per chapter, a row per paragraph) have Herbert Giles's English, and Lionel Giles's selections with Forke's Yang Chu. The rest of the Four Books and the Five Classics (the Daxue, Zhongyong, Shijing, Shujing, Yijing, Liji and Chunqiu, in `buildFourBook` and after it) are TLS's text beside James Legge's English, read from Sacred Texts (and for the Annals, the University of Virginia's edition) by `scripts/confucian-classics.mts`; the Shijing's poems are cut out of TLS's text by `scripts/shijing-poems.py`. The Analects' and Mengzi's further translations, and how each is lined up, are in `scripts/chinese-translations.mts` and the notes. What each work has, what's rough and which translations wait to be matched is in `docs/shastra-notes.md`. **Names to edit by hand:** `data/shastra-names/<work>.json` holds each work's title, its original titles, its sections' names and its named chapters' names (sūras, suttas, the Chinese chapters…), in Bengali, English and the original's script; a name that's only a word and a number (সূক্ত ১) isn't listed. Edit a file, then `npm run shastra-names`: it writes the names into the built texts without rebuilding them, and the next `npm run shastra` keeps your edits (new works and chapters are added, nothing there is overwritten). Texts within a work (the Gītā) and khila titles aren't in it yet. The Guru Granth Sahib (`buildGuruGranthSahib`, from Shabad OS): 1,430 angs, a page each with a row per source line (2.5), Gurmukhi beside Sant Singh Khalsa's English, under its sections (Jap, the raags…); its Punjabi and Spanish layers are left out for size. The site's chapters come to about 195 MB, 46 MB packed. Source files the build doesn't read were moved out of `assets/books` (see the notes). `npm run shastra -- daodejing` builds named works alone and leaves the rest. The Jewish works are no longer on a shelf either, so the Mishneh Torah stands by its date beside the Guide. The Zohar, the Zohar Chadash and the Tikkunei Zohar (Sefaria's exports, `buildZohar` and after it) stand on a shelf of their own (`ZOHAR_SHELF`) under ইহুদি; the Zohar's contents switch between its parashot and the Vilna edition's dafs (`pages` in work.json, `ContentsViews`); its pages are named for their passages, translated in `data/zohar-titles.json`, and the Tikkunei Zohar's tikkunim are its divisions.

**Lifelines** (আয়ুরেখা; `src/lib/shastra/lifelines.ts`, drawn by `src/components/shastra/Lifeline.tsx`). Each work's card in the library has a line from 3500 BCE to now, with its key at the top of the library. A solid bar is when the work was composed, compiled or redacted, by scholarly consensus (a dot for a single year); a dotted line before it goes back to where tradition puts it (Moses for the Torah and the Mishnah's Oral Torah, the Kali Yuga's start for the Mahābhārata, Uruk's king for Gilgameš), fading out at the left for a tradition that makes it timeless or older than the line (the Vedas, the Rāmāyaṇa, the Tolkāppiyam); a grey diamond, joined by a thin line, is the earliest it's known in writing where that's much later (the Tipiṭaka at Aluvihāra, the Qurʾān's ʿUthmānic codex, the Avesta's Sasanian alphabet, the oldest copy otherwise). Hovering over a line names its years. The dates are a first pass, rough by design, and want a scholar's check; a test makes sure every work has one and that each runs in order.

**Contents and jumping.** A section can be listed by name instead of as a grid of numbers (`list` on the section, with each chapter's `original` name): the Qurʾān's 114 sūras, named in Bengali and English (`src/lib/shastra/quran-names.ts`) beside their Arabic names, since few readers know a sūra by its number; chapter pages call a sūra by name too, its number in the line under the heading and in citations. Over every chapter, a jump bar (`JumpBar`) has menus for the work's parts and their chapters, which open what's chosen at once; it reads the work's list from `/api/shastra/contents/[work]`, built ahead as a static file per work, so it adds no server function. The jump menu and the previous and next links name a chapter as the contents do, with its number before it where the name repeats in its part (`chapterNavLabel`: the Caryāpada's songs, named by their poets, 10 · Kāhnupāda). In the reader, the columns' menus stay in view under the site's bar as a long chapter scrolls (on wide screens); on phones the controls fold behind one button (পড়ার সেটিংস), and the columns, one under another in each row, are told apart by a line on the left (none, the accent, grey, dashed), with the columns' names and their lines as a key at the top, instead of each version's name over every verse. On wide screens the controls are two lines: the jump menus with the previous and next chapters, then the reader's (add a column, script, commentary) as one toolbar. The margin is as wide as the chapter's longest reference (আদিপুস্তক ১:১ on one line), a column with only one version shows its name in a box like the menus beside it, and a saved column layout is put in place before the page paints, a page opened at a verse (#p5) going back to it once it is.

**The pillars' own pages.** Each pillar's own page shows the homepage's name, tabs and search at its top (`NameSearch`): প্রত্নকোষ's (`/kosha`, `listing`) with its results under them, or with nothing searched its index; প্রত্নশাস্ত্র's library (`/shastra`), প্রত্নক্রম's (`/krama`) and প্রত্নলিপি's (`/lipi`), each `docked`. A search in প্রত্নকোষ's bar elsewhere goes on at `/kosha`, and a tab goes to that pillar's page. Moving between the homepage and প্রত্নকোষ's or প্রত্নশাস্ত্র's page is a view transition (`src/lib/faceTransition.ts`, `TransitionLink`, styles at the end of `typography.css`): the name and search glide from the middle of the homepage to the top, and the index or library slides up from below. প্রত্নক্রম's and প্রত্নলিপি's pages, and browsers without View Transitions, and people who ask for less motion, simply change page. The top bar leaves out its own name and search on these pages.

**The IPA chart** (`/pronunciation/ipa`, `IPAChart`): Simple is the IPA's own chart (`src/data/ipa-chart.json`), Detailed every symbol on Wikipedia's consonant and vowel charts with audio (`ipa-detailed.json`), both drawn from the same parts (one vowel chart, one table style, one card). Affricates, double articulations and clicks are written with a tie bar. `scripts/ipa-data.mjs` repaired the data and fetches recordings from Wikimedia Commons as local MP3s; Commons rate-limits bulk downloads, so those it couldn't fetch still play Commons' own MP3 transcodes, and running the script again later downloads them. 55 sounds have no recording anywhere.

**Pillars and faces.** প্রত্ন has four pillars, in this order everywhere: প্রত্নশাস্ত্র, প্রত্নকোষ, প্রত্নক্রম and প্রত্নলিপি (`PILLARS` in `src/lib/site.ts`; `open: false` marks the two still being built). A page's pillar is its address (`pillarOf`: the Unicode pages are প্রত্নলিপি's, the entries and their reference pages প্রত্নকোষ's); the homepage, the feedback page and the like are প্রত্ন's as a whole. প্রত্নকোষ and প্রত্নশাস্ত্র are also faces (`FACES`, `faceOf`): the two with a search in the top bar.

The top bar keeps the 古 mark on every page, leading home, then the name of the page's pillar, or প্রত্ন on a page of the whole, which opens a menu of the four (`PillarMenu`: the current one filled, each leading to its home, the ones being built marked). Beside it are the pillar's links: সূচি, নির্দেশিকা and ধ্বনি for প্রত্নকোষ, গ্রন্থসূচি for প্রত্নশাস্ত্র, সময়চিত্র and উৎস for প্রত্নক্রম once it opens, none for প্রত্নলিপি; on a phone, more than one link moves into the name's menu. Its search has two modes joined to the box, শাস্ত্র and কোষ, starting in the page's face; below 768 px an icon opens it over the whole bar, with a close button. At the right are the feedback button (মতামত, or মতামত / অনুরোধ on প্রত্নকোষ's pages; an icon on phones), the Unicode map (its UNi mark, `UnicodeLogo`), the language button (one button naming the other language, বাং or EN) and the theme.

Under the name on the homepage and the pillars' own pages are the four tabs (`PillarTabs` in `NameSearch`), of one width over the search bar: the chosen one is filled and joined to the bar, and the bar and its filters are that pillar's. প্রত্নকোষ's bar searches as you type, with its filters under it (ধারণা, ধ্বনিমাধুর্য, লিঙ্গ) and সব ভুক্তি দেখুন; প্রত্নশাস্ত্র's (`ShastraHomeSearch`) suggests codes and goes to the search page, its filters (গ্রন্থ, ভাষা, পাঠ) adding their codes, beside সব গ্রন্থ দেখুন; প্রত্নলিপি's searches the Unicode names (`LipiSearch`); প্রত্নক্রম's says it's being built (`KramaTab`) while `KRAMA_OPEN` is off. The name follows the tab: `HomeLogotype` on the homepage (below), `FaceLogotype` on প্রত্নকোষ's and প্রত্নশাস্ত্র's pages (প্র and ত্ন stay, sliding to keep the word centred, while কোষ gives way to শাস্ত্র), `PillarLogotype` on প্রত্নক্রম's and প্রত্নলিপি's. The logotypes are drawn from `src/components/brand/marks.ts` (brand revision 3, which also thickened ত্ন's mātrā) and `pillar-marks.ts`.

`SHASTRA_LISTED` in `site.ts` takes প্রত্নশাস্ত্র off the menus: its tab goes, and the top bar offers শাস্ত্র mode only on its own pages. প্রত্নশাস্ত্র's pages stay out of search engines (noindex, no sitemap) either way, until that's changed on each page.

**The homepage** (`src/app/page.tsx`, `src/components/home`). On a first visit in a tab, 古 opens it: the screen starts inside the mark's box and pulls back until the whole mark stands in the middle, then it flies to its place at the top left and the page shows (`IntroReveal`; the head script sets `data-intro` before paint, sessionStorage keeps it to once a tab, a click or key ends it, and people who ask for less motion never see it; if the script never runs, CSS takes the cover away after 6 s). Under the name প্রত্ন (`HomeLogotype`: every ending drawn once, the chosen tab's shown) are four tabs, one per pillar, শাস্ত্র first (`PillarTabs` in `NameSearch`, in the order of `PILLARS` in `site.ts`, which the whole site follows): plain words, the chosen one filled and joined to the bar. With none chosen the box searches across them (`AllSearch`: names, passages, and a character typed alone); কোষ and শাস্ত্র search as on their own pages, লিপি searches the Unicode names (`LipiSearch`), and ক্রম says it's being built while `KRAMA_OPEN` is off. A tab is `/?face=…`; choosing it again clears it. The name, tabs and search fill the first screen but for a strip, where the day's row (`TodayRow`) shows its top: আজ, the weekday, the Bengali date as Bangladesh keeps it (`src/lib/calendar/bangabda.ts`: the year from 14 April, the first six months of 31 days, Falgun 29 or 30), the Gregorian and the Hebrew (`src/lib/calendar/hebrew.ts`: fixed arithmetic, which the runtime's Intl has as the `hebrew` calendar; the file gives the months' names, and it's the daytime's date, though a Hebrew day starts at sunset) and the Hijri (`src/lib/calendar/hijri.ts`: not arithmetic, since a month starts when the crescent is seen, so it's the runtime's Umm al-Qura date moved back by `BANGLADESH_DAYS_BEHIND`, 1, as Bangladesh's moon-sighting committee usually runs a day behind Saudi Arabia; set it to 0 when the committee's announcement says so). On a phone আজ stands larger beside two lines, the weekday and civil dates over the Hebrew and Hijri; from lg they are one line. Then the four pillars side by side, each under its name (which leads to its home), each with its pick of the day, taken from its own list in turn by Dhaka's date (`src/lib/today.ts`): a verse, which leads, in its original script with a translation; a name; an event, the next on today's date to come round, once প্রত্নক্রম is open (until then 古 upside down, as on its under-construction page, and a line on what will stand there); and a character, large. A pillar still being built is marked তৈরি হচ্ছে beside its name. No counts. The verses and characters are short lists in `data/today`, written by `node scripts/build-today.mts` from the built texts and the Unicode pages: change the lists at its top and run it again.

Static pages only pick up data edits after a rebuild. The cached search index needs a server restart. `sitemap.ts`, `robots.ts` and `manifest.ts` are generated routes too.

### Entry pages

Each entry has a Simple and a Detailed view. The Detailed view adds, among other sections, the etymology trees with their confidence scores, the sound figures, the attestations, and a character-by-character breakdown of every written form in the entry: headword, variants, every stage of every tree, sound-alikes, false etymologies, cognates and names it's confused with. Each character opens a drawer from the bottom with its Unicode details and a link to the map.

### The admin page

`/koSAdhyakSa` edits entries, the language table and the Bengali terms. Sign in with `ADMIN_PASSWORD`; the cookie lasts 30 days, and changing the password signs everyone out. The editor has a form for every field, etymology lines as cards with a live drawing and confidence score, a preview of the real page, and a JSON view. It runs the data checks as you type. New entries start unpublished.

Where saves go:

- **On your computer:** straight into the files in `data/`, which you commit yourself.
- **On the live site,** which can't change its own files: saves wait in Redis until you press Push. Then they all go to GitHub in one commit, and Vercel redeploys from it. This needs `GITHUB_TOKEN` and `GITHUB_REPO`. Set `ADMIN_SAVES_TO_GITHUB=1` to work this way locally.

### Submissions

Both forms post to server actions in `lib/submissions/actions.ts`, with a limit of attempts per address per hour.

**The pop-up** (`FeedbackDialog`, in the layout, its forms loaded on first use) opens from the top bar's button on every page, and from an entry's panel. It fits where it's opened (`pillarOf` in `site.ts`): the form's "about" choice starts at the page's pillar (প্রত্ন as a whole on the homepage, the feedback page and the like), the message's hint follows that choice, and a box offers to send the page's address along, or on an entry's page the entry (`FeedbackEntry`). The request for a new name is প্রত্নকোষ's, so its tab, and "/ অনুরোধ" on the button, show only on its pages. Each message records its pillar and page, and the editors' alert names both.

- **With Redis** (`KV_REST_API_URL` and `KV_REST_API_TOKEN` from Vercel's Storage tab, or Upstash's own `UPSTASH_REDIS_REST_*` names), each submission is added to a list there.
- **Without it,** each is a line in `submissions/requests.jsonl` or `submissions/feedback.jsonl`. Set `SUBMISSIONS_DIR` to store them elsewhere. The folder holds phone numbers, emails and payment IDs, so it's excluded from git and from build traces.
- **On Vercel without Redis,** the forms show as closed instead of losing what people send. This is decided at build time, so redeploy after adding Redis.
- **Alerts:** with `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` set, a bot sends each new submission to the editors' chat. The submission is saved first, so a failed alert loses nothing.

The request form won't send until `BKASH_NUMBER` and `REQUEST_FEE_TAKA` are set in `site.ts`. The site can't check a payment against bKash. It only checks that a transaction ID looks valid and hasn't been used on another request, so each one has to be matched by hand.

### Environment

| Variable | For |
|---|---|
| `ADMIN_PASSWORD` | The admin page. In `.env.local`, write each `$` as `\$` |
| `GITHUB_TOKEN`, `GITHUB_REPO` | Admin saves on the live site |
| `ADMIN_SAVES_TO_GITHUB` | `1` to save through GitHub locally too |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Redis, for submissions and admin saves on the live site |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Alerts for new submissions |
| `SUBMISSIONS_DIR` | Where submissions go without Redis |

`SITE_URL` in `src/lib/site.ts` is the site's address. Canonical links, the sitemap and the link previews use it, so set it to the real domain when there is one. `.env.local` and `submissions/` stay out of git.

### Offline

The site is installable and readable offline (`public/sw.js`). Pages come from the network first, and each one opened is kept, so it opens again offline. Built scripts and styles come from the cache. The Unicode section's data and fonts are kept as they're opened, and the map's saved pages stand in for each other offline. A page that was never opened shows `/offline`. Pages marked `no-store`, such as search results and the admin page, are never kept.

## Frontend conventions

- **Language, view, theme:** stored in `localStorage` and applied before first paint as `html[data-lang]`, `html[data-view]` and the `dark` class. Both versions of the content ship in the HTML and CSS hides one, so nothing flashes.
  - Use `<T bn="..." en="..." />`, or the classes `lang-bn` and `lang-en`.
  - The default view is Detailed; the view classes are `view-simple` and `view-detailed`.
- **Bengali is never bold.** Tiro Bangla has one weight, and faux-bold smears conjuncts, so CSS blocks it. Build hierarchy with size.
- **Each mode shows one language.** No English in brackets inside Bengali.
- **Bengali is plain, modern and standard.** Every Bengali string the site shows is everyday Bengali a general reader understands at once: short sentences, one idea each, an example rather than a definition. No dense Sanskritised or scholarly shorthand. Where a Bengali coinage would sound unnatural or obscure, write the familiar English term in Bengali letters (লোগোগ্রাম, ফন্ট, সাইন লিস্ট). Fix old strings when you touch them.
- **Sanskrit is written in Bengali script,** with Vedic accents where the source has them and ৱ for व. Hindi stays in Devanagari, and so does the Devanagari row of a transliteration table.
- **Line breaks in quotations:** an attestation's `original_script` and `transliteration` can hold `\n`, and the page keeps the lines.
- **The Unicode section's Bengali** uses transliterated English terms, such as ক্যারেক্টার and ব্লক, so they can be found in Unicode's own documents. Every label is in `data/unicode-labels.json`, through `UL` in `src/lib/unicode/labels.ts`; edit a translation there.
- **Links between entries:** write `[[marjan|মারজান]]` in prose fields, or set `linked_entry` on a transmission stage to link its form. A test fails if the target doesn't exist. Keep them out of glosses, which also reach search results and page descriptions as plain text.
- **Uncertain steps:** set `"uncertain_link": true` on a transmission stage when the step from the stage before it is a guess. The tree breaks the line there and adds a ? in a diamond.
- **Roots:** set `"root": true` on a stage whose form is a root, such as Arabic `س-م-ر` or Sanskrit `√gam`. It's drawn boxed, letter by letter when the letters are written apart.
- **Branching stages:** a transmission stage can have `parts`, one path per part, each ending in the form that joined. Parts can nest, and `lost: true` marks a part that disappeared. The tree draws them above the stage they form. `allStages()` in `data/stages.ts` walks a path with its parts.
- **Trees outside the etymology:** sound-alikes and false etymologies take a `transmission_path` too, with the same stages and parts. In the admin page it's the "Add the word's history" or "Add the path claimed" button inside each item's card.
- **Spellings:** `variants` and `common_misspellings` are Bengali only, enforced by a test; the ‘ that marks an Arabic ʿayn, as in শা‘ইরা, is allowed inside them. `latin_spellings` is for search and is never shown. `confused_with` lists other names, in Bengali, with a note on how they differ.
- **Cognates:** a cognate can name a future entry through `entry_slug`, which links once that entry exists. `linkedFrom()` in `data/catalog.ts` shows the reverse link on the other entry, so only one side needs writing. `cognate_families` groups them by the word they share.
- **Name usage:** `headword.name_usage` says where a word goes in a full name. `kind` is `name`, `connector` (bin, binte) or `bound` (-al, -ul, -ur). The last two aren't names by themselves, so entries for them hide the sound figures. Write a bound part's headword with its hyphen, like `-আল`; the Index files it under the letter.
- **Fonts:**

| Text | Font | Loaded through |
|---|---|---|
| Bengali | Tiro Bangla | `next/font` |
| Latin | Newsreader, patched with the dotted and lined letters, tilde below, subscripts, ɱ and ʾ ʿ it lacks (`scripts/patch-newsreader.py`) | `src/fonts` |
| IPA | Noto Serif subset | `src/fonts`, because Google's subsets lack the tie bar |
| CV skeletons, codes | JetBrains Mono | `next/font` |
| Urdu/Persian, Arabic, Sanskrit | Gulzar, Amiri, Tiro Devanagari Sanskrit | `next/font` |
| Russian and general fallback | Noto Serif | `next/font` |
| Old Babylonian cuneiform | Cuneiform OB | `src/fonts` |
| CJK, other Indic, Thai, Armenian, ancient scripts and more | Noto families | Google Fonts at runtime, only where used (`fonts/onDemand.ts`) |
| The Unicode section's alternatives | Noto CJK by region, Unifont, Last Resort | The font switcher, only when picked |
| The reading pages' alternatives | A menu per script (Roman in two: originals and transliterations by how many marks each shows, translations with the easier-reading fonts first), from `assets/fonts` and Google Fonts | The reader's font menus (`fonts/choices.ts`), only when picked, remembered per menu |

  A script code with no font fails the checks. To support a new one, give it a Google Fonts family in `fonts/onDemand.ts`.
- **Colours:** use `text-accent` for emphasis, active states and hover (`#4B0101` in light mode, `#E8A79E` in dark), and `text-muted` for secondary text. Both pass AA contrast. Confidence tiers keep their own colours. The stone scale in `tailwind.config.ts` is built on CSS variables, so Tailwind's opacity modifiers, such as `bg-stone-900/40`, have no effect on it; write the colour as `rgba(...)` instead.
- **The mark:** `AncientGlyph` draws 古 as separate strokes and takes its colour from the accent. Its geometry is in `brand/marks.ts`, shared with the link previews. `src/app/icon.svg` is the favicon, and `/glyph` is an unlinked review sheet of every state.
- **The logotype:** `Logotype` is প্রত্নকোষ traced from Old Bengali letterforms and takes the text colour. The standalone files are `public/brand/logotype.svg` (with `logotype-krama.svg` and `logotype-lipi.svg` for প্রত্নক্রম and প্রত্নলিপি, which `PillarLogotype` draws from `brand/pillar-marks.ts`) and `public/brand/glyphs/`. `LogotypeSerif` is the topbar version: Tiro Bangla's outlines with a hand-drawn hanging ন in place of its modern ত্ন (`public/brand/logotype-serif.svg`).
- **The footer's swashes:** three crayon strokes, last in the footer on every page, a CSS background (`.swashes` in `styles/typography.css`). They're `public/brand/three-swashes.svg` on every theme but the inverted one, where they're `three-swashes-white.svg`, the same textures made white by their lightness. Each file carries its textures as WebP.
- **Tailwind only scans `src/app`, `src/components` and `src/pages`.** Classes written only in `src/lib` won't exist.
- **`src/lib/search` runs in the browser.** Keep filesystem code out of it, and keep the sign table out of client components.

## Common tasks

**Add a name**

The easiest way is the admin page: type the new slug and fill in the form. To write the file by hand:

1. Copy `data/templates/register.template.json` to `data/registers/[slug].json`. `data/templates/README.md` lists the options for each field.
2. Store only `ipa` and `stress` under `phonetics`.
3. Give each trajectory `confidence: { criteria, consensus_level }`, and point `editorial_verdict.primary_trajectory_id` at the main one.
4. Fill in the Bengali twins, and leave the editorial dates blank.
5. Optionally add the two satellite files.
6. Run `npm test`. It dates the new entry, then checks it.

**If the name uses something new**

- A new language: add it to `data/languages.json` and its Bengali name to `data/terms.json`, or use the admin page's Languages screen.
- A new source language for the search filter: add it to `SOURCE_LANGUAGES` in `indexer.ts`.
- A hieroglyphic word: add it to `EGYPTIAN_WORD_LAYOUTS`.
- A new script: add it to `fonts/onDemand.ts` with a Google Fonts family, or to `scripts/registry.ts` for one of the built-in fonts.
- A new abbreviation in the text: add it to `reference/abbreviations.ts`, or spell it out.

**Change a formula:** edit the constants, update the tests that pin the old numbers, and run `npm test`.

**Update the Unicode data:** replace the files in `vendor/unicode` and run `npm run unicode`. For the fonts, replace them in `vendor/fonts` and run `scripts/build-unicode-fonts.py`. The cuneiform page's data (`public/unicode/cuneiform/signs.json`) comes from Andrew Senior's Cuneify in `assets/cuneify` and the sign names there: run `node scripts/build-cuneify-data.mts` after `npm run unicode` (the build's cuneiform works read the same file), and `python scripts/build-cuneiform-fonts.py` for its hands' fonts (`public/fonts/cuneiform/`) and their coverage. Cuneiform is read back by its neighbours with `public/unicode/cuneiform/context.json` (`src/lib/cuneiform/context.ts`): bigrams of readings, and of kinds of reading (determinative, logogram, CV, VC, CVC…) where a pair is rare, learned from the readings eBL's editors give each sign of every manuscript line (Gilgameš, Enūma eliš, the Theodicy, the Dialogue of Pessimism; each word Akkadian or Sumerian as eBL marks it) and from ETCSL's Sumerian composites. A word is read as a run of segments, each one sign or a run of up to eight read as one (gilgameš₂, seven signs; dir, SI.A; {id₂}, A.ENGUR): every run the sign list, Oracc's counts or the editions read as one is a candidate, each segment weighted by how often texts read those signs so among all readings, every way of cutting the word weighed together (`readSegments`), the likeliest given and each segment's probability. `node scripts/build-cuneify-context.mts` builds it (it reads assets/books, about a minute) and measures it on every tenth verse kept out, all its manuscripts together. Signs read as the editors read them, by the commonest reading alone, by neighbours one sign at a time, and with runs: Akkadian 69.7%, 85.0%, 90.7% (of the 702 signs the editors read in runs, 0%, 0%, 91.5%); Sumerian 70.9%, 79.2%, 92.6% (267 in runs: 94.0%). Those are literary texts like the training's; other genres will do worse.

## Open items

- Set `GITHUB_URL` in `src/lib/site.ts`, so the footer links to the repository.
- Set `SITE_URL` to the real domain once there is one.
- Write the reference pages a scholarly dictionary needs, such as About and Bibliography.

- প্রত্নশাস্ত্র: a jump bar across works, to go from a passage in one work to the same passage or a related one in another (a Gītā verse to its Bengali commentary, the Tanakh to the Mishnah that cites it), after the jump bar within a work.

**Stored or installed but unused**

- Data fields no page reads: `status`, `has_satellites`, `semantics.mood`, trajectory `immediate_source` and `cultural_prominence`.
- Dependencies: `clsx`, `tailwind-merge`.
- `assets/`: source material, such as fonts, and the texts in `assets/books`, sorted by work, then recension, then where they came from (GRETIL, VedaWeb, TITUS, Vaidhika Dharma and others). Only `scripts/build-shastra.mts` reads them; the rest wait for later phases. The Talmud's sources (`assets/books/Jewish Canon/Talmud/`), the Avesta (`assets/books/Avesta/`), Gilgameš, Enūma eliš, Nāgārjuna, the Mesopotamian wisdom texts, the Caryāpada, the Classical Persian poets and the Dead Sea Scrolls are kept out of git (.gitignore), most for their size; the Talmuds built from the former are in content/shastra, and a full build without those sources keeps them.

**Local development**

Two Next servers in this folder share `.next` and can corrupt each other's output, including losing all Tailwind styles. Run one at a time. If styles vanish, stop the server, delete `.next` and restart.

The development server sometimes keeps a 404 for an entry added while it runs. Reload, or restart the server.
