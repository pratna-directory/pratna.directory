# প্রত্ন (Pratna)

প্রত্ন is a site on old words, old texts and old scripts, in Bengali and English. It stands on four pillars:

| Pillar | Address | What it is | State |
|---|---|---|---|
| প্রত্নশাস্ত্র (Pratnaśāstra) | `/shastra` | A library of old texts, read in their original scripts beside their translations | Open, unlisted while it's tested |
| প্রত্নকোষ (Pratnakoṣa) | `/kosha` | An etymological dictionary of Bengali and South Asian personal names | Open |
| প্রত্নক্রম (Pratnakrama) | `/krama` | A record of events in Bengal and Bangladesh | Closed for now |
| প্রত্নলিপি (Pratnalipi) | `/lipi` | Tools for scripts: a Unicode map, Han characters, cuneiform, Bijoy, Arabic calligraphy | Being built |

It's built with **Next.js 16** (Turbopack), **React 19**, **TypeScript** and **Tailwind 3**, and deployed on Vercel at [pratna.vercel.app](https://pratna.vercel.app). There is no database: entries are JSON files in `data/`, read by pure TypeScript functions on the server. Redis is used only on the live site, to hold form submissions and admin saves, since the host can't write files. `docs/pratna-pillars-plan.md` is the plan for the pillars.

## Contents

1. [What this repository holds](#what-this-repository-holds)
2. [Getting started](#getting-started)
3. [The site as a whole](#the-site-as-a-whole)
4. [প্রত্নশাস্ত্র: the library](#প্রত্নশাস্ত্র-the-library)
5. [প্রত্নকোষ: the dictionary](#প্রত্নকোষ-the-dictionary)
6. [প্রত্নক্রম: the record of events](#প্রত্নক্রম-the-record-of-events)
7. [প্রত্নলিপি: scripts](#প্রত্নলিপি-scripts)
8. [Shared services](#shared-services)
9. [Routes](#routes)
10. [Frontend conventions](#frontend-conventions)
11. [Open items](#open-items)

---

## What this repository holds

This is the site's full code, published without its data. Everything that runs the site is here: the pages, components, engines, build scripts, tests and docs. What the code reads is not:

- **Entries and corpora:** the dictionary's entries (`data/registers`, `data/satellites`) but two; `data/krama/events` and `data/krama/sources`; `data/today`; `data/shastra-names`; and প্রত্নশাস্ত্র's sources (`assets/`) and build (`content/`).
- **Built data:** `public/unicode` (`npm run unicode`, from `vendor/unicode`), the IPA chart's recordings, and the search index and packed chapters the build makes.

**What is kept:**

- **Two entries.** প্রত্ন (`pratna`), which `/guide` is built around, with its satellites; and মারজান (`marjan`), the linking example below. Its link to মারজানা, which isn't included, is plain text here.
- **The data's shape.** `data/templates/` holds the entry template and every field's options, `src/types` the types, and `src/lib/data/checks.ts` the rules.
- **The small tables the code imports.** `data/languages.json`, `terms.json`, `ui-labels.json`, `unicode-labels.json` and `data/lipi/`.
- **Stubs, so the build runs.** `content/shastra/routes.json` is `{}`, and `data/krama` has its domains, epochs and banned terms but no events.

With these, `npm run dev` starts: প্রত্নকোষ shows the two entries, and the other pillars show empty lists. The tests that read the data skip without it (`npm test` reports them as skipped). Fonts without an open licence are left out, so the font menus here offer fewer choices than the live site's.

---

## Getting started

```bash
npm install
npm run dev           # http://localhost:3000 (builds প্রত্নশাস্ত্র's search index first if there's none)
npm test              # stamps changed entries, then runs every test and data check (Node's built-in runner)
npm run lint          # ESLint 9 with Next's rules, across the whole project
npm run build         # production build, after building প্রত্নশাস্ত্র's search index
npm start             # serve the production build
```

| Command | Does |
|---|---|
| `npm run stamp` | Dates and versions only the entries that changed |
| `npm run unicode` | Rebuilds `public/unicode` from `vendor/unicode` |
| `npm run shastra` | Rebuilds `content/shastra` from `assets/books`, then the search index. `npm run shastra -- daodejing` builds named works alone and leaves the rest |
| `npm run search-index` | Rebuilds only প্রত্নশাস্ত্র's search index, `content-search/`, from `content/shastra` |
| `npm run pack` | Compresses প্রত্নশাস্ত্র's chapters into `content-packed/` for the live site (`npm run build` does it) |
| `npm run shastra-names` | Lists new names in `data/shastra-names`, writes the files' names into `content/shastra`, and reindexes |

**Node:** the tests rely on Node running TypeScript natively, so use Node 22.18 or newer. They were last run on Node 26.

**Local development:**

- **One server at a time.** Two Next servers in this folder share `.next` and can corrupt each other's output, including losing all Tailwind styles. If styles vanish, stop the server, delete `.next` and restart.
- **Stale pages.** The development server sometimes keeps a 404 for an entry added while it runs: reload, or restart the server. Static pages only pick up data edits after a rebuild, and the cached search index needs a server restart.
- **Rebuilding প্রত্নশাস্ত্র.** The build clears `content/shastra` first, so a work that's dropped or moved leaves nothing behind. A dev server running meanwhile may cache the moment `routes.json` was missing, and needs a restart.

---

## The site as a whole

### Pillars and faces

- **Order.** The four pillars come in this order everywhere: প্রত্নশাস্ত্র, প্রত্নকোষ, প্রত্নক্রম, প্রত্নলিপি (`PILLARS` in `src/lib/site.ts`; `open: false` marks the two still being built).
- **A page's pillar** is its address (`pillarOf`): the Unicode pages are প্রত্নলিপি's, the entries and their reference pages প্রত্নকোষ's. The homepage, the feedback page and the like belong to প্রত্ন as a whole.
- **Faces.** প্রত্নকোষ and প্রত্নশাস্ত্র are also faces (`FACES`, `faceOf`): the two with a search in the top bar.

### Switches in `src/lib/site.ts`

| Switch | Off means |
|---|---|
| `SHASTRA_LISTED` | প্রত্নশাস্ত্র leaves the menus: its tab goes, and the top bar offers শাস্ত্র mode only on its own pages. Its pages stay out of search engines (noindex, no sitemap) either way, until that's changed on each page |
| `KRAMA_OPEN` | Every `/krama` page shows an under-construction page, except to someone signed in to the admin page, and প্রত্নক্রম's tab says it's being built |
| `KOSHA_LIST_MEANINGS` | প্রত্নকোষ's lists (the `/kosha` index and results, and the names in the homepage's search) show the names alone, so the short meaning is read on the entry's page |

`SITE_URL` is the site's address, used by canonical links, the sitemap and the link previews; `GITHUB_URL` is the repository's, for the footer.

### The top bar

- **Left:** the 古 mark on every page, leading home. Then the name of the page's pillar, or প্রত্ন on a page of the whole, which opens a menu of the four (`PillarMenu`: the current one filled, each leading to its home, the ones being built marked).
- **The pillar's links:** সূচি, নির্দেশিকা and ধ্বনি for প্রত্নকোষ; গ্রন্থসূচি for প্রত্নশাস্ত্র; সময়চিত্র and উৎস for প্রত্নক্রম once it opens; none for প্রত্নলিপি. On a phone, more than one link moves into the name's menu.
- **Search:** two modes joined to the box, শাস্ত্র and কোষ, starting in the page's face. Below 768 px an icon opens it over the whole bar, with a close button. The bar leaves its name and search out on the pillars' own pages.
- **Right:** the feedback button (মতামত, or মতামত / অনুরোধ on প্রত্নকোষ's pages; an icon on phones), the Unicode map (its UNi mark, `UnicodeLogo`), the language button (one button naming the other language, বাং or EN) and the theme.

### The homepage

`src/app/page.tsx` and `src/components/home`.

**The opening.** On a first visit in a tab, 古 opens the site: the screen starts inside the mark's box and pulls back until the whole mark stands in the middle, then it flies to its place at the top left and the page shows (`IntroReveal`).

- The head script sets `data-intro` before paint, and sessionStorage keeps it to once a tab.
- A click or key ends it. People who ask for less motion never see it.
- If the script never runs, CSS takes the cover away after 6 s.

**The name and tabs.** Under the name প্রত্ন (`HomeLogotype`: every ending drawn once, the chosen tab's shown) are four tabs, one per pillar, শাস্ত্র first (`PillarTabs` in `NameSearch`). They're plain words, the chosen one filled and joined to the bar.

- **No tab chosen:** the box searches across the pillars (`AllSearch`: names, passages, and a character typed alone).
- **কোষ and শাস্ত্র** search as on their own pages; **লিপি** searches the Unicode names (`LipiSearch`); **ক্রম** says it's being built while `KRAMA_OPEN` is off.
- A tab is `/?face=…`; choosing it again clears it. A search in প্রত্নকোষ's bar goes on at `/kosha`, and old `/?q=...` addresses redirect there.

**The day's row** (`TodayRow`). The name, tabs and search fill the first screen but for a strip, where the day's row shows its top; while the reader stays at the top it rises a little and settles, over and over (`TodayPeek`; still for those who ask for less motion).

- **The dates:** আজ, the weekday, then the day in four calendars. On a phone আজ stands larger beside two lines, the weekday and civil dates over the Hebrew and Hijri; from `lg` they're one line.

  | Calendar | Worked out by |
  |---|---|
  | Bengali, as Bangladesh keeps it | `src/lib/calendar/bangabda.ts`: the year from 14 April, the first six months of 31 days, Falgun 29 or 30 |
  | Gregorian | The runtime |
  | Hebrew | `src/lib/calendar/hebrew.ts`: fixed arithmetic, which the runtime's Intl has as the `hebrew` calendar; the file gives the months' names. It's the daytime's date, though a Hebrew day starts at sunset |
  | Hijri | `src/lib/calendar/hijri.ts`: not arithmetic, since a month starts when the crescent is seen. It's the runtime's Umm al-Qura date moved back by `BANGLADESH_DAYS_BEHIND` (1), as Bangladesh's moon-sighting committee usually runs a day behind Saudi Arabia; set it to 0 when the committee's announcement says so |

- **The moon** (`MoonPhase`), at the row's right: tonight's moon drawn from the visitor's clock and redrawn every ten minutes, with its phase and how much is lit.
  - The phase comes from `src/lib/moon.ts`: the moon's elongation with the main periodic terms (Meeus, ch. 48), good to a fraction of a percent of its lit part.
  - Clicked, it opens a window with the tithi (each 12° of elongation, শুক্ল প্রতিপদ to অমাবস্যা), the moon's age, Dhaka's moonrise and moonset, and the next four phases in the visitor's own time zone.
  - The phase times and the rise and set come from the US Naval Observatory's public API (`src/lib/moonData.ts`), each day's answer cached for half a day. If it doesn't answer within three seconds, the phases are worked out on the site and the rise and set left out; the window says which.
- **The picks:** the four pillars side by side, each under its name (which leads to its home), each with its pick of the day, taken from its own list in turn by Dhaka's date (`src/lib/today.ts`). No counts.
  - **প্রত্নশাস্ত্র:** a verse, which leads, in its original script with a translation.
  - **প্রত্নকোষ:** a name.
  - **প্রত্নক্রম:** an event, the next on today's date to come round, once it's open. Until then, 古 upside down, as on its under-construction page, and a line on what will stand there.
  - **প্রত্নলিপি:** a character, large.
  - A pillar still being built is marked তৈরি হচ্ছে beside its name.
- The verses and characters are short lists in `data/today`, written by `node scripts/build-today.mts` from the built texts and the Unicode pages: change the lists at its top and run it again.

### The pillars' own pages

- **Layout.** Each pillar's own page shows the homepage's name, tabs and search at its top (`NameSearch`): প্রত্নকোষ's (`/kosha`, `listing`) with its results under them, or with nothing searched its index; প্রত্নশাস্ত্র's library (`/shastra`), প্রত্নক্রম's (`/krama`) and প্রত্নলিপি's (`/lipi`), each `docked`.
- **The name follows the tab:** `HomeLogotype` on the homepage; `FaceLogotype` on প্রত্নকোষ's and প্রত্নশাস্ত্র's pages (প্র and ত্ন stay, sliding to keep the word centred, while কোষ gives way to শাস্ত্র); `PillarLogotype` on প্রত্নক্রম's and প্রত্নলিপি's.
- **The bars:** প্রত্নকোষ's searches as you type, with its filters under it (ধারণা, ধ্বনিমাধুর্য, লিঙ্গ) and সব ভুক্তি দেখুন. প্রত্নশাস্ত্র's (`ShastraHomeSearch`) suggests codes and goes to the search page, its filters (গ্রন্থ, ভাষা, পাঠ) adding their codes, beside সব গ্রন্থ দেখুন. প্রত্নলিপি's searches the Unicode names. প্রত্নক্রম's says it's being built (`KramaTab`) while `KRAMA_OPEN` is off.
- **Moving between them.** Between the homepage and প্রত্নকোষ's or প্রত্নশাস্ত্র's page is a view transition (`src/lib/faceTransition.ts`, `TransitionLink`, styles at the end of `typography.css`): the name and search glide from the middle of the homepage to the top, and the index or library slides up from below. প্রত্নক্রম's and প্রত্নলিপি's pages, browsers without View Transitions, and people who ask for less motion simply change page.

### The not-found page

`not-found.tsx` shows the tilted 古 and one of three drawings, each a mask in the text's colour: হট্টিমা টিম্ টিম্; a duck on the water drawn in layers (`public/brand/duck`: the bird bobs while three strokes of water drift sideways; still under reduced motion); or Lilith with a forked staff. They come in a random order that shows a device all three before any comes again (`NotFoundArt`, `pickRoundRemembered`).

---

## প্রত্নশাস্ত্র: the library

Old texts with their translations side by side, aligned paragraph by paragraph or verse by verse. It's unlisted while it's tested: noindex, not in the nav or the sitemap.

### How a work is built

```text
assets/books/…                 the sources (over a gigabyte), sorted by work, then recension, then where they came from
        │  scripts/build-shastra.mts       npm run shastra
        ▼
content/shastra/[work]/        work.json (titles, versions, contents) and chapters/*.json (aligned segments)
content/shastra/routes.json    every chapter address, for src/proxy.ts
        │
        ├── scripts/build-search.mts   →  content-search/    the search index (built, never committed)
        └── scripts/pack-shastra.mts   →  content-packed/    the chapters, Brotli-compressed (built, never committed)
```

- **Kept apart from `data/`.** `content/shastra` (about 195 MB of chapters) is plain JSON in the repository. `npm run build` packs the chapters with Brotli into `content-packed/` (about 46 MB). The live site reads those (`src/lib/shastra/packed.ts`, about 1.5 ms to unpack a chapter, once, when its page is first rendered), while `npm run dev` reads the plain files.
- **No sources needed to deploy.** The live build is `npm run build` (the search index, then `next build`) and reads only `content/shastra`, so `assets/books` isn't needed. Source files the build doesn't read were moved out of `assets/books` (see `docs/shastra-notes.md`). Many sources are kept out of git (.gitignore), most for their size; a full build without them keeps the works already built from them.
- **Chapters on first visit.** The epics and the Vedas have about 5,800 chapters, which built ahead made every deployment some 300 MB larger, so a chapter is rendered the first time it's opened and kept after. `src/proxy.ts` (Next.js's middleware) checks each chapter address against `content/shastra/routes.json` first and answers an unknown one with a 404; otherwise the site's loading screen would answer it with 200 and the empty page would be kept.
- **Notes.** What each work has, what's rough, and which translations wait to be matched is in `docs/shastra-notes.md`.

### The library page

- **Grouping.** `/shastra` groups the works by tradition (বৈদিক ও হিন্দু, বৌদ্ধ, ইহুদি-খ্রিস্টান for the Bible and its versions, ইহুদি for the Dead Sea Scrolls and the rabbinic works, ফারসি সাহিত্য for the Persian poets, and so on), by age (`?view=age`) or by the original's language (`?view=language`). The map is by slug in `src/lib/shastra/catalogue.ts`; a test fails when a listed work has none. Under each heading, shelves and works keep the order in [The works](#the-works).
- **Getting about.** A row of buttons jumps to each heading and marks the one being read (it sticks under the header on a phone). A filter box narrows the cards by name in any script, without diacritics (ঋগ্বেদ, ṛgveda, rigveda).
- **Names.** Works under a heading go by their name there (তৈত্তিরীয় সংহিতা), the rest by their own titles, each with its original title in its script. Breadcrumbs name every shelf. Shelf names are Bengali words and write ব; the works' Sanskrit titles keep ৱ.

**Shelves.** Some works stand together on a shelf (`shelf` and `shelfTitle` in work.json):

- A **top shelf of shelves** (বেদ) only keeps them together, without a heading, which would seem to hold the works after it too. The shelves under it (ঋগ্বেদ, যজুর্বেদ and its Black and White) have headings, set in from the left with a line.
- A **top shelf of works** (তালমুদ; শা নগ্‌বা ঈমুরু over Gilgameš's versions) has a heading and is set in the same way.
- Everything else stands on its own, in the order it was written (`period`).

**Lifelines** (আয়ুরেখা; `src/lib/shastra/lifelines.ts`, drawn by `src/components/shastra/Lifeline.tsx`). Each work's card has a line from 3500 BCE to now, with its key at the top of the library. Hovering over a line names its years.

| Mark | Means |
|---|---|
| Solid bar (a dot for a single year) | When the work was composed, compiled or redacted, by scholarly consensus |
| Dotted line before it | Back to where tradition puts it: Moses for the Torah and the Mishnah's Oral Torah, the Kali Yuga's start for the Mahābhārata, Uruk's king for Gilgameš |
| Dotted line fading out at the left | A tradition that makes it timeless or older than the line: the Vedas, the Rāmāyaṇa, the Tolkāppiyam |
| Grey diamond, joined by a thin line | The earliest it's known in writing, where that's much later: the Tipiṭaka at Aluvihāra, the Qurʾān's ʿUthmānic codex, the Avesta's Sasanian alphabet, otherwise the oldest copy |

The dates are a first pass, rough by design, and want a scholar's check. A test makes sure every work has one and that each runs in order.

### The works

Each entry says what the work holds, where its text comes from, and how it's built. Builders named in `code` are in `scripts/build-shastra.mts` unless said otherwise.

#### Vedic and Hindu

**The Vedas** (`shelveVedas`): the four in their traditional order, the Yajurveda parted into Black and White, each work a recension. All are accented where their sources are.

| Veda | Recensions |
|---|---|
| Ṛgveda | Śākala saṃhitā with its accents and its padapāṭha (the source's ten verses at 1.191.17–26 are khila, so they're left out there), followed by its khila (Scheftelowitz, unaccented, its words written apart as the source divides them) |
| Black Yajurveda | Taittirīya, Maitrāyaṇī, Kāṭhaka, Kapiṣṭhala-Kaṭha |
| White Yajurveda | The Vājasaneyi in its Mādhyandina and Kāṇva recensions |
| Sāmaveda | Kauthuma. No digital text of the Jaiminīya has been found; the shelf says so |
| Atharvaveda | Śaunaka, and Paippalāda (Bhattacharya, unaccented) |

- **From GRETIL:** the Atharvaveda, Harivaṃśa and khila, in IAST, turned into Devanagari when built (`src/lib/shastra/iast.ts`), the Atharvaveda's accents into the Ṛgveda's marks. That conversion takes the whole accented Ṛgveda to IAST and back unchanged but for 26 verses, all spacing or a hiatus IAST can't tell from a diphthong.
- **From TITUS:** the Maitrāyaṇī, Kāṭhaka and Kapiṣṭhala-Kaṭha, in IAST with ʰ for aspiration. The build reads TITUS's level markers (Kanda, Prapathaka, Anuvaka, Pada…), drops its apparatus (footnotes, cross-references, quotation marks, page footers), and prints any character left over, so new apparatus shows up.
- **Unaccented manuscripts.** Where a saṃhitā's manuscripts have no accents (the Kapiṣṭhala-Kaṭha, parts of the Kāṭhaka), a stretch with no marks is left unaccented in every script, rather than read as all udātta.
- **Dandas.** Vaidhika Dharma's texts keep their own dandas; only the epics' verse lines get one added.
- **Checked.** Against VedaWeb's van Nooten–Holland text, only 40 of 10,552 verses come out with more acutes, all from that edition's metrical restorations or slips in the source.

**The epics:** the Critical Editions of the Rāmāyaṇa and of the Mahābhārata.

- The Mahābhārata carries the **Harivaṃśa** as its khila, and names the **Bhagavad Gītā** inside it (Bhīṣmaparvan 23–40); see [Inside a work](#inside-a-work).

#### Buddhist

**The Tipiṭaka**, in Pali, on SuttaCentral's structure (`scripts/suttacentral.mts`).

- **The text:** the Mahāsaṅgīti text (bilara-data), its books under the Vinaya, Sutta and Abhidhamma piṭakas, a chapter to each sutta or rule (or run of short suttas) under its vagga, saṃyutta or nipāta. Addressed and cited by SuttaCentral's numbers: `/shastra/tipitaka/sn/12/15`, SN 12.15:2.
- **Chapter names.** A khandhaka is named by its khandhaka, not its first section's heading (`sections`). A title loses a range with its number (2–8. Tela-madhu…). A sutta SuttaCentral leaves unnamed (~, the Aṅguttara's peyyālas) takes its vagga's name. A file without text (the nuns' pārājikas 1–4, given as the monks') is no chapter. A chapter of several shows its range in the contents (SN 12.72–81, Pd 2–8).
- **Columns beside it:** Sri Lanka's Buddha Jayanti edition (GRETIL; `readBjtTipitaka` parses it at its own headings) and the PTS edition, lined up with its paragraphs word by word. The three are editions of one recension, not recensions apart.
- **Bengali:** পবিত্র ত্রিপিটক stands beside the Pali by default, lined up with its rows on the volumes' paragraph numbers, the suttas' titles and the names in them (`scripts/tipitaka-bn.mts`).
  - The Dhammasaṅgaṇī's Bengali was lost in conversion.
  - The Pātimokkha's rules are taken from the Vibhaṅga's translation (`bengaliPatimokkha`).
  - The Jātaka's verses come from Ishanchandra Ghosh's stories, which stand in the commentary menu, told before the verses they lead to (`bengaliJataka`).
  - The printed volumes set note marks and ornaments in symbol fonts, which the conversion lost along with the footnotes they head. `scripts/tipitaka-glyphs` reads each mark's font and each such note from the volumes' PDFs and puts them back: 245 footnotes restored, 22 spliced lines removed, and 857 marks turned into the characters their fonts drew.
- **Cleaning** (`paliBlocks`): drops GRETIL's notice, the PTS and BJT page references, the variant readings below a line of dashes, note numbers stuck to words, and the typist's notes comparing editions. Some variant notes outside those blocks remain.
- **Storage.** The Pali is stored romanised (`romanized` on the version, a third the size of Devanagari). The reader turns it into Devanagari (`romanToDeva`) and on into Bengali script, Devanagari or IAST, like the Sanskrit.

**Nāgārjuna:** six works on a shelf of their own (`NAGARJUNA_SHELF`), GRETIL's editions lined up by their Sanskrit.

**Buddhist Sanskrit** (`buildBuddhistSanskrit`): BuddhaNexus's segmented DSBC and GRETIL e-texts, 606 of them, named and grouped by DharmaNexus's catalogue. Built as one work but unlisted (`unlisted` in work.json: no page, contents entry, search index or packed chapters) until better sources are found.

**The Caryāpada** stands on its own: Shastri's edition from Bengali Wikisource, a row to each couplet.

| Layer | Source | Shown as |
|---|---|---|
| Bengali explanation, Munidatta's Sanskrit commentary, footnotes | Shastri's edition | A commentary after each song, set apart in a box, chosen from menus of their own (`comments` on a version) |
| The lost songs and lines (23's end, 24, 25, 48) | Prabodh Chandra Bagchi's Sanskrit reconstruction from the Tibetan, with a Bengali rendering, from চর্যাগীতি পরিক্রমা's appendix (`data/caryapada-reconstructions.json`) | Rows in their place |
| Nirmal Das's reading | চর্যাগীতি পরিক্রমা (`readParikrama`) | A column; his meaning and inner meaning as a commentary; his variants and notes on the readings, which have no menu but show with the texts whose marks they explain (`annotates`) |
| Atindra Majumdar's চর্যাপদ | `readAtindra` | The same way |
| Jyotirmoy Nandy's and Subrata Augustine Gomes's verse translations | `readNandy`, `readGomes` | Columns. Where Nandy has none, the site editor's translation in his manner shows in his column, noted (`data/caryapada-editor-translation.json`, `standIn.always`) |
| The Tibetan translation | The Derge Tengyur (`readTengyur`) | A column, with a Bengali-script layer by Aksharamukha's Tibetan rules (`tibetanTo`) |

#### Jewish and Christian

**The Bible's ancient texts and versions** stand on a shelf (`HEBREW_BIBLE_SHELF`): the Tanakh, the Samaritan Pentateuch, the Septuagint, the Targums, the Peshitta, the Vulgate, and the Geʿez Bible with a romanised layer.

- Each version is a work of its own beside the Tanakh, not a column of it, since their books, order and numbering differ.
- Every chapter links to the Tanakh's (or the Septuagint's, or the New Testament's) for the same passage, and `linkBack` gives those the links the other way.

**The Tanakh:**

- **Default columns:** the Hebrew with vowels (Leningrad Codex) beside JPS's Gender-Sensitive English of 2023 with its notes.
- **In the menus:** the Hebrew with cantillation, without marks, and as Miqra according to the Masorah (after the Aleppo Codex, with its paragraph signs and ketiv/qere); JPS's translations of 1985 and 1917.
- **Books:** its 39 books in the Tanakh's own order, under the headings Torah, Neviʾim and Ketuvim (`group` on a section), named as the Bengali Bible names them and cited as in English (Gen 1:1).
- `sefariaVerse` moves Sefaria's inline footnotes to the end of their verse and turns small capitals (L<small>ORD</small>) into capitals.

**The New Testament:** in Greek (SBLGNT), with the Bengali Bible's book names. The signs pointing into its apparatus, which isn't included, are dropped.

**The rabbinic works** (no longer on a shelf, so each stands by its date):

| Work | Structure | Columns |
|---|---|---|
| Mishnah | Its six orders as the contents' headings, its 63 tractates in the order of printed editions with their names in Bengali letters, cited m. Berakhot 1:1 | The vocalised received text (Torat Emet) beside Joshua Kulp's English; in the menus the Kaufmann manuscript (its own numbering kept as small raised letters) and the Vilna edition of 1913 |
| Talmuds | The two Talmuds on a top shelf (`TALMUD_SHELF`, তালমুদ) | See the notes |
| Mishneh Torah | Its introduction and fourteen books as headings, in Maimonides' order, its 88 sets of laws with Bengali names, cited MT Blessings 1:1. The lists of commandments, without chapters, are one chapter each | Torat Emet's vocalised Hebrew (which numbers the laws as Touger does; Wikisource's where it lacks a set) beside Eliyahu Touger's English with its notes; in the menus Wikisource's Hebrew and the translations of Sefaria's community, Hyamson and Birnbaum |
| Guide for the Perplexed | Stands by its date beside the Mishneh Torah | Judeo-Arabic, Hebrew, English |
| Zohar, Zohar Chadash, Tikkunei Zohar | On a shelf of their own (`ZOHAR_SHELF`) under ইহুদি, from Sefaria's exports (`buildZohar` and after it). The Zohar's contents switch between its parashot and the Vilna edition's dafs (`pages` in work.json, `ContentsViews`); its pages are named for their passages, translated in `data/zohar-titles.json`. The Tikkunei Zohar's tikkunim are its divisions | |

**The Dead Sea Scrolls** (`buildDeadSeaScrolls`): one work under ইহুদি, Abegg's transcription from the ETCBC's Text-Fabric files, a scroll to a chapter and a line to a row, its restorations faded in brackets. Its biblical scrolls are linked both ways with the Tanakh. No translation yet.

#### Islamic

**The Qurʾān:**

- **Default columns:** Uthmani Arabic beside Saheeh International's English with its notes. The modern-spelling Arabic, Pickthall and Yusuf Ali can be switched on.
- **The bismillah** inside the Arabic's first āyah is set apart as an unnumbered line, as printed copies do.
- **The qirāʾāt, in the menus:** the King Fahd Complex's eight riwāyāt (Ḥafṣ, Shuʿba, Warsh, Qālūn, al-Dūrī, al-Sūsī, al-Bazzī, Qunbul), each laid on Ḥafṣ's āyahs with its own āyah numbers and in its own font (`riwayatOnHafs`, `HANDS`); nquran.com's notes on the ten readings; and Corpus Coranicum's variants. From `assets/books/Qiraat`, kept out of git.
- **Contents:** the 114 sūras listed by name (`src/lib/shastra/quran-names.ts`), in Bengali and English beside their Arabic names, since few readers know a sūra by its number.

**The hadith** stand on a shelf of their own, in two. Their sources are in `assets/books/Hadith`, kept out of git, and the kitābs' names in `data/hadith-titles.json`.

| Group | Collections | Source and layout |
|---|---|---|
| Sunni | The Muwaṭṭaʾ, the six books, an-Nawawī's Forty | hadith-api: Arabic, Bengali and the English sunnah.com gives. A page per kitāb, numbered through the book, with modern scholars' grades and sunnah.com's bāb headings |
| | ad-Dārimī, al-Adab al-Mufrad, ash-Shamāʾil, Riyāḍ aṣ-Ṣāliḥīn, Mishkāt al-Maṣābīḥ, Bulūgh al-Marām | sunnah.com's pages |
| | The Musnad of Aḥmad | The Arabic only, a hundred to a page |
| Shia | The Four Books: al-Kāfī, al-Faqīh, Tahdhīb, al-Istibṣār | ThaqalaynData: a page per bāb, cited by its path, English where it has a human translation |
| | Nahj al-Balāgha | Its sermons, letters and sayings numbered as printed |

#### Persian

**The Avesta** (`AVESTA_SHELF`): Geldner's text in the Avestan script and in transcription, with Cantera's and the English. The Avesta has no name in Avestan, so its shelf shows its Middle Persian name, abestāg, in Inscriptional Pahlavi letters (𐭠𐭯𐭮𐭲𐭠𐭪).

**Classical Persian poetry** (`buildPersian`), from Ganjoor's open export, under ফারসি সাহিত্য: a work for each poet (Rudaki, the Shahnameh, Naser Khosrow, Khayyam's rubāʿīs, Rumi, Saadi, Hafez, Jami's Haft Awrang). In Nastaʿlīq, a couplet to a row with its two hemistichs on two lines. No translation yet.

#### Mesopotamian

**Gilgameš** (`GILGAMESH_SHELF`): a top shelf under শা নগ্‌বা ঈমুরু, the Standard Babylonian epic's own title. It holds the Sumerian poems of Bilgames, the Old Babylonian, Middle Babylonian and Standard Babylonian versions, and two Neo-Assyrian fragments, from eBL and ETCSL. The cuneiform is made in the build by Cuneify and shown in fonts of the manuscripts' hands.

**Enūma eliš**, built the same way from eBL's edition with Foster's English and King's of 1902, stands on its own.

**Wisdom texts:** the Babylonian Theodicy and the Dialogue of Pessimism from eBL, and A Man and His God from ETCSL, each on its own.

#### Chinese

Chinese text uses the on-demand Noto Serif TC (`src/lib/fonts/onDemand.ts`), loaded when a page first shows it. Search matches characters as typed, so a query in simplified characters won't find the traditional text until a conversion table is added. The Chinese works stand by date, on no shelf.

| Work | Chinese | English | Layout |
|---|---|---|---|
| Daodejing (`buildDaodejing`) | The received 81 chapters, Thesaurus Linguae Sericae (Kanripo KR5c0057) | Legge, 1891 | Its two parts (Daojing 1–37, Dejing 38–81), a page each with a row per chapter, cited by chapter |
| Analects (`buildAnalects`) | Kanripo's text in the standard division (KR1h0004, chapters 1.1, 1.2…) | Legge | One page per book. Legge divides about half the books differently, so `alignChapters` lines his chapters up with the standard ones, by order, length, joins and splits, and whether both open with 子曰 / The Master said. Where he joins chapters they share a row (10.8–11); where he splits one its row holds both. The build prints every such row (16, in books 5, 6, 7, 9, 10, 11, 14 and 15; book 10 has most) |
| Mengzi (`buildMengzi`) | Legge's, as Wikisource pairs them, block by block | Legge | Its 14 parts (1A–7B). Rows numbered by the canonical chapter and Legge's paragraph (1A.7.4; the turns of a dialogue within one paragraph lettered, 1A.7.3a), from his 1875 edition, matched to the rows word by word (`mengziNumbers`) |
| Zhuangzi | TLS | Herbert Giles | Inner, Outer and Miscellaneous chapters; a page per chapter, a row per paragraph (`buildChineseOnly`) |
| Liezi | TLS | Lionel Giles's selections, with Forke's Yang Chu | The same |
| Daxue | TLS's Liji, chapter 42 | Legge, 1893, in Zhu Xi's arrangement; in the menus his Liji of 1885 | One page. The 1893 is placed paragraph by paragraph by likeness to the 1885 (`placeByLikeness`) |
| Zhongyong | TLS's Liji, chapter 31 | Legge, 1893; in the menus his Liji | One page |
| Shijing | TLS, the Mao text | Legge's verse translation, 1876 | 305 poems, a page each with a row per stanza, in 30 sections under the four parts. `scripts/shijing-poems.py` cuts the poems out of TLS's text |
| Shujing | TLS, the received 58 chapters | Legge, SBE 3, 1879 | A page per chapter in the four dynasties' books |
| Yijing | TLS, with the Ten Wings | Legge, SBE 16, 1882 | A page per hexagram, Legge's judgment, line texts, Tuan and Xiang placed by what each row is |
| Liji | TLS, 49 chapters | Legge, SBE 27–28, 1885 | A page per chapter |
| Chunqiu | TLS, the Annals alone | Legge, 1872, in the University of Virginia's edition | A page per duke, entries numbered year.entry |

The Four Books and Five Classics past the Analects and Mengzi (`buildFourBook` and after it) are read from Sacred Texts and the University of Virginia's edition by `scripts/confucian-classics.mts`. The Analects' and Mengzi's further translations, and how each is lined up, are in `scripts/chinese-translations.mts` and the notes.

#### Sikh

**The Guru Granth Sahib** (`buildGuruGranthSahib`, from Shabad OS): 1,430 angs, a page each with a row per source line (2.5), Gurmukhi beside Sant Singh Khalsa's English, under its sections (Jap, the raags…). Its Punjabi and Spanish layers are left out for size.

### Inside a work

- **Texts within a work** (`inner` in work.json, `within` on their chapters). The Mahābhārata names the Bhagavad Gītā (Bhīṣmaparvan 23–40, with the received text's chapter names). The library and the work page link straight to it, its chapters are drawn in the accent colour in the contents with a legend, and each of its pages opens with a band naming it as the Gītā's chapter.
- **Khila** (`khila` in work.json, added by `appendKhila`): the Mahābhārata carries the Harivaṃśa (sections hv1–hv3, `/shastra/mahabharata/hv2/46`, cited HV 46.12), and the Ṛgveda its khila (sections kh1–kh5, `/shastra/rigveda/kh2/6`, cited Kh 2.6.1).
  - Each comes from its own edition, so it's its own version, and a chapter shows only the versions it has.
  - The library, the work page (set apart under a dashed line with a খিল label) and each khila chapter (a band) mark them.
  - Their old addresses as works of their own redirect there (`next.config.ts`).
- **Citations.** A chapter can carry its own citation prefix (`cite`), as the Sāmaveda's SV 1.194 and the Harivaṃśa's HV 46.12 need. A prefix can be bilingual; ending in a colon, it takes the number straight after (`2:` gives the Qurʾān's 2:255, `Matt 5:` gives Matt 5:3).
- **One-level works,** such as the Yajurveda's forty adhyāyas, live at `/shastra/[work]/1`.
- **Original names.** A section can carry its name in the original's script (`original`, from its first chapter's heading by `withOriginals`), shown beside its Bengali and English names: the Tanakh's books (בראשית), the Mishnah's tractates and the Mishneh Torah's sets of laws in Hebrew, the New Testament's books in Greek (ΚΑΤΑ ΜΑΘΘΑΙΟΝ, also under each chapter's heading). A chapter can show its own name in its original language under its heading (`heading`, as each sūra's).

### The reader

`/shastra/[work]/[...ref]`, drawn by `src/components/shastra/ShastraReader.tsx`.

**Columns:**

- **Which show:** a column for each version not set to start hidden (`hidden`); where a chapter has no such version of a kind, the first of that kind it has. The original comes first.
- **Menus:** each column has a menu of its kind's versions: the original text (any version in the original's language, so a padapāṭha or another spelling) or translations. The reader can add columns, whose menus offer every version under those two headings, and remove them. A version shown in one column is greyed out in the others.
- **Remembered** per work in the browser. A saved layout is put in place before the page paints, and a page opened at a verse (`#p5`) goes back to it once it is.
- **Two languages.** Native menus can't switch language, so each column has a Bengali menu and an English one, and the language switch shows one.
- **Right to left.** The script classes make right-to-left scripts inline-block, to sit inside Bengali in entries, so the reader sets its paragraphs back to block, and they start from the right.

**Layout:**

- **Wide screens:** the controls are two lines: the jump menus with the previous and next chapters, then the reader's own (add a column, script, commentary) as one toolbar. The columns' menus stay in view under the site's bar as a long chapter scrolls.
- **Phones:** the controls fold behind one button (পড়ার সেটিংস). The columns, one under another in each row, are told apart by a line on the left (none, the accent, grey, dashed), with the columns' names and their lines as a key at the top.
- **The margin** is as wide as the chapter's longest reference (আদিপুস্তক ১:১ on one line). A column with only one version shows its name in a box like the menus beside it.

**Sanskrit and Pali in Bengali script.** The Sanskrit is stored in Devanagari and shown in Bengali script by default, or in Devanagari or IAST (`src/lib/shastra/indic.ts`).

- **व** is ৱ, which Tiro Bangla draws as the usual ব-ফলা inside a conjunct. Readers can also choose:
  - ৱ with ব-ফলা in conjuncts (a real ba-ফলা then gets a ZWNJ);
  - ব everywhere;
  - the reverse convention some Sanskrit printing uses: ব for va and U+11DF1 BENGALI LETTER ALTERNATE BARGIYA BA (Unicode 18.0) for ba. No font has that letter yet, so its button shows ৰ and the reader shows a notice when it's chosen.
- **ৎ:** ta with a hasanta is ৎ unless the next letter is one ta joins with (ত থ ন ম য র ল ব ৱ), as Aksharamukha writes it.
- **য়:** य is য় after a vowel but not after an anusvara.
- **Vedic accents:**
  - ॒ and ॑ are kept in Bengali and Devanagari. In IAST they're read back into the accents themselves, an acute on the udātta and a grave on an independent svarita (`vedicAccents`); in a padapāṭha ऽ becomes a hyphen.
  - The Sāmaveda marks its accents with numerals above the syllable (Devanagari Extended). Bengali fonts lack them, so in Bengali script they're superscript Bengali figures after the syllable (`<sup>`, the one tag the reader adds itself), and in IAST superscript figures.
  - The Yajurveda's anusvāra sign ᳪ (gomukha) is kept, and is ṃ in IAST.
  - The Taittirīya's long svarita ᳚ is kept in Devanagari and read as a svarita in IAST, but shown as the plain svarita stroke in Bengali script: Bengali fonts lack it, and the browser would draw the whole syllable in another font.

**Verse photocards** (`VerseCardDialog`, drawn by `src/lib/shastra/verseCard.ts`, loaded the first time it's used). A share button beside each numbered verse's copy button makes the verse into an image card.

- **What's on it:** the verse in the columns on screen, each in the page's own font; the work's Bengali title and the reference at the bottom left (the English reference under it when the site is in English); 古 and প্রত্ন at the bottom right. Footnotes inside a translation are left off.
- **Choices:** 1080 × 1350 or 1080 × 1080; light or dark, starting in the site's theme; any column can be left off the card.
- **Long verses:** the text shrinks to fit and keeps the verse's own line breaks where it can. If it's still too long, the end is cut with … and the dialog says so.
- **Out:** Download PNG, or Share, which opens the device's share sheet with the PNG; where there's none it copies the image, and if that fails it downloads it.

### Contents and jumping

- **Named lists.** A section can be listed by name instead of as a grid of numbers (`list` on the section, with each chapter's `original` name), as the Qurʾān's sūras are. Chapter pages call a sūra by name too, its number in the line under the heading and in citations.
- **The jump bar** (`JumpBar`), over every chapter, has menus for the work's parts and their chapters, which open what's chosen at once. It reads the work's list from `/api/shastra/contents/[work]`, built ahead as a static file per work, so it adds no server function.
- **Chapter names.** The jump menu and the previous and next links name a chapter as the contents do, with its number before it where the name repeats in its part (`chapterNavLabel`: the Caryāpada's songs, named by their poets, 10 · Kāhnupāda).
- **Big works.** A work's contents draw each book's chapter numbers only once that book is opened. A work of over a thousand chapters doesn't send its books' chapter lists with its contents page: each is fetched as its book is opened, from a static file per section (`/api/shastra/contents/[work]/[section]`, `contentsList`).

### Search

`src/lib/shastra/search-*.ts` and `fold.ts`; the page is `/shastra/search`.

**Folding.** Every passage of every version of every work is in the index, folded:

- Marks, case and punctuation are dropped (Hebrew points and cantillation, Greek accents, Arabic harakat); final ς reads as σ, ٱ as ا.
- Sanskrit and Pali are folded through IAST with v as b, so a query in Bengali script (turned into Devanagari letter for letter, `bengaliToDeva`), Devanagari or Roman letters finds the same text, accents or not.

**Matching.** A passage matches when it has every word of the query (inside a word, unless `/word`), every "phrase" as it stands, and none of the -words. Results are passages, in the library's order and each work's reading order, with the versions they matched in listed under each.

**Slash codes** (`search-codes.ts`, also listed on the search page). Several codes of one kind search any of them; unknown codes are named back.

| Narrows to | Codes |
|---|---|
| A book | `/rv`, `/mbh`, `/tanakh`, `/tipitaka`, `/quran`… |
| A group | `/veda`, `/yv`, `/kyv`, `/syv`, `/av`, `/itihasa`, `/jewish` |
| A part of a book, by its section id after a dot | `/mbh.6`, `/tanakh.gen`, `/tipitaka.dn`, `/mishnah.berakhot` |
| A text inside a book, or a khila | `/gita`, `/hv`, `/rvkh` |
| A language | `/sa`, `/pi`, `/he`, `/ar`, `/jrb`, `/grc`, `/en` |
| The original or the translations | `/orig`, `/trans` |
| Whole words | `/word` |

**The search bar** (`ShastraSearchBar`) suggests the codes as one types a slash, and a book's parts too on the search page. It stands on the library page, and on each book's page starting with that book's code.

**Results** show the words around the first match, from the chapter itself (the excerpts' function), with matches underlined, Sanskrit and Pali in the script and ৱ chosen in the reader.

**Speed.** The index loads per work on first use (unpacking all of it takes about a third of a second, the Tipiṭaka's 0.06 s) and stays in memory. A search across everything takes about half a second once loaded.

### Names to edit by hand

`data/shastra-names/<work>.json` holds each work's title, its original titles, its sections' names and its named chapters' names (sūras, suttas, the Chinese chapters…), in Bengali, English and the original's script. A name that's only a word and a number (সূক্ত ১) isn't listed.

1. Edit a file.
2. Run `npm run shastra-names`. It writes the names into the built texts without rebuilding them.
3. The next `npm run shastra` keeps your edits: new works and chapters are added, and nothing there is overwritten.

Texts within a work (the Gītā) and khila titles aren't in these files yet.

### Sizes on Vercel

Each function stays well under Vercel's 250 MB:

| Function | Gets | Size |
|---|---|---|
| Chapters | The packed chapters, with both Talmuds | About 94 MB with its code |
| Excerpts | The packed chapters | About 49 MB |
| Search | The index alone (`content-search/`, its passages Brotli-packed: about 24 MB, 131 MB unpacked) | About 28 MB with its code |
| Every function under `/shastra` | The works' descriptions (`content/shastra/*/work.json`, 7.5 MB) | |

- **Why the descriptions go everywhere:** the contents page reads `?view=`, so it runs on request, and without them it found no works once deployed and showed its shelves empty.
- **Who decides:** the texts' folders are named as the code runs (`runtimePath`), so the build's tracing doesn't send them to every page that imports the loaders; `next.config.ts` alone decides which function gets which.
- **Exact keys.** The include keys there match any route containing them, so the chapters' key names its route exactly (`/shastra/\[work\]/\[...ref\]`); a looser `/shastra/**` would send the chapters to the search too. The search reads only the index, never `content/shastra`, for the same reason.

---

## প্রত্নকোষ: the dictionary

### How data reaches the page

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

**Added when an entry is loaded:**

| Computed field | From |
|---|---|
| `phonetics.target` / `source`: `skeleton`, `syllable_count`, `coda_types`, `terminal_sound` | Each IPA string |
| `phonetics.metrics`: sonority, sweetness, open-syllable ratio | Target IPA |
| `phonetics.vibe_preset` | Target IPA |
| `trajectory.confidence.score` and `tier` | `criteria` and `consensus_level` |

`StoredEntry` is the shape on disk and `PratnakoshaEntry` the shape after loading; both are in `src/types/pratnakosha.ts`.

**Two languages:**

- Paired text uses `{ "en": "...", "bn": "..." }`.
- Proper names and single strings use a sibling field: `title` and `title_bn`, `gloss` and `gloss_bn`, `meaning` and `meaning_bn`, `note` and `note_bn`.
- Bengali mode shows the Bengali, or the English when there is none. The checks warn about a missing Bengali twin in stage glosses, gender notes, variant notes, attestation comments, hieroglyph notes and cognate meanings, and the tests require them in every entry.
- Language names come from `data/terms.json` and `data/languages.json`; a name not listed falls back to English. The admin page's Languages screen edits both and lists the names still missing.

**Satellites** (`data/satellites/transliterations`, `translations`): both optional, shown on entry pages only. A satellite appears if its file exists; `has_satellites` isn't read.

### The engines

**Phonotactics** (`phonotactics.ts`): IPA → phonemes → syllables → metrics.

- **Skeleton:** handles aspirates, affricates, diphthongs, syllabic consonants, geminates and tone letters. It also works out syllables when no breaks are written.
- **Sonority:** the mean rank of a name's phonemes × 10. Ranks run from open vowels (10) down to plosives (1).
- **Sweetness:** 60% sonority + 40% open-syllable ratio, −8 per heavy coda, −6 per harsh geminate, clamped to 0–100.
- **Vibe**, checked in this order:
  1. `soft_flowing`: all syllables open, sweetness above 78, at least half the consonants sonorant
  2. `melodic_crisp_finish`: only the last syllable closes, on one stop or nasal
  3. `grand_resonant`: 3 or more syllables
  4. `crisp_modern`: everything else

The tuning values are named constants at the point of use.

**Confidence** (`confidence.ts`): the score is the sum of these points.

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

**Paleography** (`paleography.ts`):

- **MdC:** `parseMdc` builds a tree, which becomes Unicode format controls (`mdcToUnicodeQuadrats`) and block layouts (`mdcToQuadratLayout`). `*` binds tighter than `:`.
- **Word layouts:** `EGYPTIAN_WORD_LAYOUTS` maps a linear sign string to its MdC, and `ScriptText` uses it automatically. Words not listed stay linear. Tests confirm each layout has exactly its key's signs.
- **Arabic script:** `fa`, `ur` or `Aran` gets Nastaʿlīq (Gulzar); otherwise `ar` or `Arab` gets Naskh (Amiri).
- **Direction:** `formatBidiChain` isolates each step of a plain-text chain. `RichText` isolates right-to-left runs in prose and sets IPA in its font.

**Search** (`indexer.ts` and `search/index.ts`):

- `getSearchIndex()` builds one row per published entry from the registers alone. It's cached in production and rebuilt on each request in development. The rows go to the browser, where `filterRows` does the matching.
- `foldText` removes Latin diacritics and punctuation, so `*sarrat` finds `*śarrat-`. It never strips Bengali vowel signs.
- Name matches rank above gloss matches, and spellings in `variants`, `common_misspellings` and `latin_spellings` find the entry too.
- Filter state lives in the URL: `q`, `concept`, `sound`, `gender`, `browse`.

**Data checks** (`checks.ts`): one set of rules, used in two places. `npm test` runs them on every entry, and the admin page runs them as you type and again before saving. Errors block a save; warnings don't. They cover:

- required fields and Bengali-only spellings;
- language and script codes (each script needs a font);
- links to other entries;
- attestations' links into প্রত্নশাস্ত্র: their form as you type, and that the chapter and verse exist on saving and in `npm test`, which read the built chapters;
- abbreviations the Abbreviations page doesn't list;
- at most one earliest attestation, compounds, and missing Bengali twins.

A test also fails if the template falls behind the fields the entries use.

**Stamping** (`stamp.ts`): `npm run stamp`, which `npm test` runs first, takes a fingerprint of each entry and its satellites, ignoring layout, key order and blank fields. When it changes, the entry's `updated_at` moves to now and its version goes up by one in the last place, once per day with edits. A new entry gets its `created_at` and version 1.0.0. Only the editorial block is rewritten, so the rest of the file keeps its layout.

### Entry pages

Each entry has a Simple and a Detailed view (`SimpleEntry.tsx` is the Simple one). The Detailed view adds, among other sections, the etymology trees with their confidence scores, the sound figures, the attestations, and a character-by-character breakdown of every written form in the entry: headword, variants, every stage of every tree, sound-alikes, false etymologies, cognates and names it's confused with. Each character opens a drawer from the bottom with its Unicode details and a link to the map.

### Writing entries

- **Links between entries:** write `[[marjan|মারজান]]` in prose fields, or set `linked_entry` on a transmission stage to link its form. A test fails if the target doesn't exist. Keep them out of glosses, which also reach search results and page descriptions as plain text.
- **Line breaks in quotations:** an attestation's `original_script` and `transliteration` can hold `\n`, and the page keeps the lines.
- **Uncertain steps:** set `"uncertain_link": true` on a transmission stage when the step from the stage before it is a guess. The tree breaks the line there and adds a ? in a diamond.
- **Roots:** set `"root": true` on a stage whose form is a root, such as Arabic `س-م-ر` or Sanskrit `√gam`. It's drawn boxed, letter by letter when the letters are written apart.
- **Branching stages:** a transmission stage can have `parts`, one path per part, each ending in the form that joined. Parts can nest, and `lost: true` marks a part that disappeared. The tree draws them above the stage they form. `allStages()` in `data/stages.ts` walks a path with its parts.
- **Trees outside the etymology:** sound-alikes and false etymologies take a `transmission_path` too, with the same stages and parts. In the admin page it's the "Add the word's history" or "Add the path claimed" button inside each item's card.
- **Spellings:** `variants` and `common_misspellings` are Bengali only, enforced by a test; the ‘ that marks an Arabic ʿayn, as in শা‘ইরা, is allowed inside them. `latin_spellings` is for search and is never shown. `confused_with` lists other names, in Bengali, with a note on how they differ.
- **Cognates:** a cognate can name a future entry through `entry_slug`, which links once that entry exists. `linkedFrom()` in `data/catalog.ts` shows the reverse link on the other entry, so only one side needs writing. `cognate_families` groups them by the word they share.
- **Name usage:** `headword.name_usage` says where a word goes in a full name. `kind` is `name`, `connector` (bin, binte) or `bound` (-al, -ul, -ur). The last two aren't names by themselves, so entries for them hide the sound figures. Write a bound part's headword with its hyphen, like `-আল`; the Index files it under the letter.

### Common tasks

**Add a name.** The easiest way is the admin page: type the new slug and fill in the form. To write the file by hand:

1. Copy `data/templates/register.template.json` to `data/registers/[slug].json`. `data/templates/README.md` lists the options for each field.
2. Store only `ipa` and `stress` under `phonetics`.
3. Give each trajectory `confidence: { criteria, consensus_level }`, and point `editorial_verdict.primary_trajectory_id` at the main one.
4. Fill in the Bengali twins, and leave the editorial dates blank.
5. Optionally add the two satellite files.
6. Run `npm test`. It dates the new entry, then checks it.

**If the name uses something new:**

| New | Do |
|---|---|
| Language | Add it to `data/languages.json` and its Bengali name to `data/terms.json`, or use the admin page's Languages screen |
| Source language for the search filter | Add it to `SOURCE_LANGUAGES` in `indexer.ts` |
| Hieroglyphic word | Add it to `EGYPTIAN_WORD_LAYOUTS` |
| Script | Add it to `fonts/onDemand.ts` with a Google Fonts family, or to `scripts/registry.ts` for one of the built-in fonts |
| Abbreviation in the text | Add it to `reference/abbreviations.ts`, or spell it out |

**Change a formula:** edit the constants, update the tests that pin the old numbers, and run `npm test`.

### Reference pages

`/guide` (built around the প্রত্ন entry, with real entry components on real data, and the Unicode terms), `/abbreviations`, `/pronunciation` and its IPA chart, `/languages`, `/revisions` and `/methodology`; see [Routes](#routes).

**The IPA chart** (`/pronunciation/ipa`, `IPAChart`):

- **Simple** is the IPA's own chart (`src/data/ipa-chart.json`); **Detailed** is every symbol on Wikipedia's consonant and vowel charts with audio (`ipa-detailed.json`). Both are drawn from the same parts: one vowel chart, one table style, one card.
- Affricates, double articulations and clicks are written with a tie bar.
- `scripts/ipa-data.mjs` repaired the data and fetches recordings from Wikimedia Commons as local MP3s. Commons rate-limits bulk downloads, so those it couldn't fetch still play Commons' own MP3 transcodes, and running the script again later downloads them. 55 sounds have no recording anywhere.

---

## প্রত্নক্রম: the record of events

The register of Bengal and Bangladesh: every event by epoch and year, a filter by words and domain, and the events on today's date. `data/krama/README.md` explains its data (events, sources, epochs, domains and the words it doesn't use); `src/lib/krama` reads it, checks it (run by `npm test`), and holds its dates and the chart's geometry.

- **Closed for now** (`KRAMA_OPEN`): every `/krama` page shows a red under-construction page (`UnderConstruction`), except to someone signed in to the admin page, which is why these pages are dynamic. `/krama` itself has the pillars' name, tabs and bar at the top, and under them, in place of the bar, the notice in the site's colours. Noindex and not in the sitemap; the footer links to it.
- **An event's page** shows its record, outcomes, contested figures, verbatim excerpt, sources and citation, with a switch to read both languages at once. Its English title, alone, is in প্রত্নক্রম's own face, Instrument Serif.
- **The timeline** puts the events on a deep-time chart, in their domains' lanes, each epoch at its own scale.

---

## প্রত্নলিপি: scripts

`/lipi` shows its name, the pillars' tabs and its search at the top, then its tools as cards (`LipiTools`). The লিপি tab and the top bar's menu lead here.

| Tool | Address | Card |
|---|---|---|
| Unicode map | `/unicode` | The UNi mark |
| Han characters | `/lipi/han` | The character 古, which the site's mark was drawn from |
| Cuneiform | `/lipi/cuneiform` | 𒌌 |
| Bijoy ⇄ Unicode | `/lipi/bijoy` | প্রত্ন as Bijoy stores it, `cÖZœ` |
| Arabic calligraphy | `/lipi/calligraphy` | |

The Han, cuneiform and Bijoy tools moved here from `/unicode/rsindex`, `/unicode/cuneify` and `/unicode/bijoy`, which redirect, with their queries.

### The Unicode section

- **The map** (`/unicode`): every Unicode block, searchable by name, code point or pasted text (`?text=`). `/unicode/U+0985` opens it at one character, with everything known about it.
- **The inspector** (`/unicode/inspect`): paste text to see every character in it, invisible ones included.
- **Credits** (`/unicode/credits`): where the Unicode data and fonts come from, and their licences.
- **Labels:** every label is in `data/unicode-labels.json`, through `UL` in `src/lib/unicode/labels.ts`; edit a translation there.
- **Updating the data:** replace the files in `vendor/unicode` and run `npm run unicode`. For the fonts, replace them in `vendor/fonts` and run `scripts/build-unicode-fonts.py`.

### Han characters

`/lipi/han`: characters by radical and stroke count, with study lists (HSK, TOCFL, Jōyō, JLPT), flash cards and stroke order.

### Cuneiform

`/lipi/cuneiform` converts transliteration to cuneiform and back, sign by sign, in the hands' fonts. Each sign offers its other readings, or the signs to choose from. `?text=`, `dir=from`, `lang=sux` and `hand=` fill it in.

**The data.** The page's data (`public/unicode/cuneiform/signs.json`) comes from Andrew Senior's Cuneify in `assets/cuneify` and the sign names there.

- Run `node scripts/build-cuneify-data.mts` after `npm run unicode`; the build's cuneiform works read the same file.
- `python scripts/build-cuneiform-fonts.py` builds the hands' fonts (`public/fonts/cuneiform/`) and their coverage.

**Reading cuneiform back** (`public/unicode/cuneiform/context.json`, `src/lib/cuneiform/context.ts`). Each sign can be read by its neighbours, each reading with its probability, or alone.

- **What it learns:** bigrams of readings, and of kinds of reading (determinative, logogram, CV, VC, CVC…) where a pair is rare. It learns them from the readings eBL's editors give each sign of every manuscript line (Gilgameš, Enūma eliš, the Theodicy, the Dialogue of Pessimism; each word Akkadian or Sumerian as eBL marks it) and from ETCSL's Sumerian composites.
- **Runs of signs:** a word is read as a run of segments, each one sign or a run of up to eight read as one (gilgameš₂, seven signs; dir, SI.A; {id₂}, A.ENGUR). Every run the sign list, Oracc's counts or the editions read as one is a candidate. Each segment is weighted by how often texts read those signs so among all readings, and every way of cutting the word is weighed together (`readSegments`). The likeliest is given, with each segment's probability.
- **Building it:** `node scripts/build-cuneify-context.mts` (it reads `assets/books`, about a minute). It measures itself on every tenth verse kept out, all its manuscripts together.

| Signs read as the editors read them | Commonest reading alone | By neighbours, one sign at a time | With runs |
|---|---|---|---|
| Akkadian | 69.7% | 85.0% | 90.7% |
| Akkadian, the 702 signs the editors read in runs | 0% | 0% | 91.5% |
| Sumerian | 70.9% | 79.2% | 92.6% |
| Sumerian, the 267 signs in runs | | | 94.0% |

Those are literary texts like the training's; other genres will do worse.

### Bijoy ⇄ Unicode

`/lipi/bijoy` converts Bijoy (SutonnyMJ and the other MJ fonts) to Unicode Bengali and back, in the browser (`src/lib/bijoy/bijoy.ts`, from the MJcdi engine on syzarn.github.io).

- It goes by whether the text has Bengali letters, or is told which way.
- Unicode → Bijoy round-trips every word of the site's Bengali that Bijoy can write, each conjunct as its glyph where Bijoy has one.
- Both boxes can show their text in Ananda Computers' Sutonny fonts (`public/fonts/sutonny`: SutonnyMJ for Bijoy, SutonnyOMJ for Unicode; an installed copy is used first) or plainly.

### Arabic calligraphy

`/lipi/calligraphy`, in three tabs (`CalligraphyTabs`). `docs/lipi-calligraphy-plan.md` is its plan. Every result downloads as SVG or PNG.

| Tab | Address | Does |
|---|---|---|
| Typing | `/lipi/calligraphy` | Sets typed Arabic in a calligraphic font, with the font's features switched on and off (`CalligraphyTool`). `/api/lipi/calligraphy` shapes the text with HarfBuzz on the server and returns an SVG of outlines. Apple (AAT) fonts, which HarfBuzz for the web can't run, are shaped by CalliPro's own engine (`src/lib/calligraphy/aat.ts`, reading `vendor/diwan/FontEngineJS.js`) |
| Letter by letter | `/lipi/calligraphy/compose` | Builds a panel from Thuluth's 1,156 letter forms, grouped by the letter they're a form of (CalliPro's groups, `data/lipi/calligraphy`), set as layers with undo and redo (`CalligraphyCompose`, `history.ts`). `/api/lipi/calligraphy/bank` serves the groups and their outlines |
| Square Kufic | `/lipi/calligraphy/kufic` | Draws banna'i Kufic on a grid of strokes and dots, with checks of the basic rules (`KuficEditor`, `kufic.ts`), and turns Arabic text into Kufic from a chart of pixel letters, each in up to four forms with variations (`kufic-text.ts`); `kufic-names.ts` offers names and phrases to start from |

**In this copy:** only the open fonts are included (Noto Nastaliq Urdu, Noto Kufi Arabic, Reem Kufi, Layla Thuluth; `src/lib/calligraphy/fonts.ts`). The AAT fonts and CalliPro's engine (`vendor/diwan`) aren't, nor is the letter bank's font, so the bank's API answers 503 and the Letter by letter tab is empty.

---

## Shared services

### Link previews

`src/lib/og`. Satori and resvg can't shape Bengali, so the text is shaped by HarfBuzz into outlines first, and resvg only draws paths. The fonts are the TrueType files in `src/fonts/og`. The images are built with the static pages.

| Preview | Shows | Made by |
|---|---|---|
| The site, and each entry (1200 × 630) | An entry's name, source form and language, the line of descent and its confidence, but not its meanings | `src/app/entry/[slug]/opengraph-image.ts` |
| প্রত্নশাস্ত্র | The glyph and its logotype | `src/app/shastra/opengraph-image.ts` |
| Each work, shared by its chapters | Its names, author, date, shelves and counts | `src/app/og/shastra/[work]/route.ts`, named in the pages' metadata by `shastraOpenGraph`: an image file beside the work's page can't be, as the chapters' catch-all route takes its address |
| The Unicode section | Its name and its parts, without the Unicode logo, which is the Consortium's mark | `src/app/unicode/opengraph-image.ts` |

### The admin page

`/koSAdhyakSa` (capitals matter) edits entries, the language table and the Bengali terms. It's not linked, not indexed, and behind a password.

- **Signing in:** with `ADMIN_PASSWORD`. The cookie lasts 30 days, and changing the password signs everyone out.
- **The editor:** a form for every field, etymology lines as cards with a live drawing and confidence score, a preview of the real page, and a JSON view. It runs the data checks as you type. New entries start unpublished.
- **Where saves go:**
  - **On your computer:** straight into the files in `data/`, which you commit yourself.
  - **On the live site,** which can't change its own files: saves wait in Redis until you press Push. Then they all go to GitHub in one commit, and Vercel redeploys from it. This needs `GITHUB_TOKEN` and `GITHUB_REPO`. Set `ADMIN_SAVES_TO_GITHUB=1` to work this way locally.

### Submissions

Both forms post to server actions in `lib/submissions/actions.ts`, with a limit of attempts per address per hour.

**The pop-up** (`FeedbackDialog`, in the layout, its forms loaded on first use) opens from the top bar's button on every page, and from an entry's panel. It fits where it's opened (`pillarOf`):

- the form's "about" choice starts at the page's pillar (প্রত্ন as a whole on the homepage, the feedback page and the like), and the message's hint follows that choice;
- a box offers to send the page's address along, or on an entry's page the entry (`FeedbackEntry`);
- the request for a new name is প্রত্নকোষ's, so its tab, and "/ অনুরোধ" on the button, show only on its pages;
- each message records its pillar and page, and the editors' alert names both.

**Storage:**

- **With Redis** (`KV_REST_API_URL` and `KV_REST_API_TOKEN` from Vercel's Storage tab, or Upstash's own `UPSTASH_REDIS_REST_*` names), each submission is added to a list there.
- **Without it,** each is a line in `submissions/requests.jsonl` or `submissions/feedback.jsonl`. Set `SUBMISSIONS_DIR` to store them elsewhere. The folder holds phone numbers, emails and payment IDs, so it's excluded from git and from build traces.
- **On Vercel without Redis,** the forms show as closed instead of losing what people send. This is decided at build time, so redeploy after adding Redis.
- **Alerts:** with `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` set, a bot sends each new submission to the editors' chat. The submission is saved first, so a failed alert loses nothing.

**Paid requests.** The request form won't send until `BKASH_NUMBER` and `REQUEST_FEE_TAKA` are set in `site.ts`. The site can't check a payment against bKash. It only checks that a transaction ID looks valid and hasn't been used on another request, so each one has to be matched by hand.

### Environment

| Variable | For |
|---|---|
| `ADMIN_PASSWORD` | The admin page. In `.env.local`, write each `$` as `\$` |
| `GITHUB_TOKEN`, `GITHUB_REPO` | Admin saves on the live site |
| `ADMIN_SAVES_TO_GITHUB` | `1` to save through GitHub locally too |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Redis, for submissions and admin saves on the live site |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Alerts for new submissions |
| `SUBMISSIONS_DIR` | Where submissions go without Redis |

`.env.local` and `submissions/` stay out of git.

### Offline

The site is installable and readable offline (`public/sw.js`).

- Pages come from the network first, and each one opened is kept, so it opens again offline.
- Built scripts and styles come from the cache.
- The Unicode section's data and fonts are kept as they're opened, and the map's saved pages stand in for each other offline.
- A page that was never opened shows `/offline`.
- Pages marked `no-store`, such as search results and the admin page, are never kept.

---

## Routes

`sitemap.ts`, `robots.ts` and `manifest.ts` are generated routes too.

**The site:**

| Route | Rendering | Content |
|---|---|---|
| `/` | Per request | The homepage: name, tabs and search, then the day's row |
| (not found) | Static | The tilted 古 and one of three drawings |
| `/request` | Per request | প্রত্নকোষ's paid requests for a new name; `?name=` prefills the name |
| `/feedback` | Static | Free feedback about প্রত্ন as a whole or one pillar (chosen in the form): general or a question. Only the pop-up can tie a message to an entry or a page |
| `/offline` | Static | Shown by the service worker for a page that was never opened; lists the saved ones |
| `/koSAdhyakSa` | Per request | The admin page |
| `/glyph` | Static | Review sheet for the mark; not linked or indexed |

**প্রত্নশাস্ত্র:**

| Route | Rendering | Content |
|---|---|---|
| `/shastra` | Static | The library |
| `/shastra/[work]` | Static | A work's titles, versions with their sources and licences, and contents |
| `/shastra/[work]/[...ref]` | On first visit, then kept | One chapter, such as `/1/1`, with the chosen versions aligned; `#p2` links to paragraph or verse 2 |
| `/shastra/search` | Static, results fetched | The search: `?q=` with words, "phrases", -words and slash codes |
| `/api/shastra/search` | Per request | `GET ?q=&offset=`: matching passages, 30 at a time, with counts by work |
| `/api/shastra/snippets` | Per request | `POST {q, items}`: each match's words around it, from the chapter, for the results |
| `/api/shastra/contents/[work]`, `/[section]` | Static | A work's chapter list, and a big work's per section, for the jump bar and contents |

**প্রত্নকোষ:**

| Route | Rendering | Content |
|---|---|---|
| `/kosha` | Per request | Its search, so `/kosha?q=...` arrives with results in the HTML. With nothing searched, names in Bengali alphabetical order, plus indexes by root and language of origin. `/browse` redirects here |
| `/entry/[slug]` | Static at build | Both views of a published entry; any other slug is a 404 |
| `/guide` | Static | Guide to entries, and the Unicode terms |
| `/abbreviations` | Static | Symbols, abbreviations and language codes, from `reference/abbreviations.ts` and `data/languages.json` |
| `/pronunciation` | Static | ISO 15919 and IPA key for Bengali, from `reference/bengali-key.ts` |
| `/pronunciation/ipa` | Static | The IPA chart |
| `/languages` | Static | Every language at a stage of an accepted etymology |
| `/revisions` | Static | Each entry's version and dates; there's no log of individual changes |
| `/methodology` | Static | The confidence scale, read from `confidence.ts` |

**প্রত্নক্রম** (all dynamic, while it's closed):

| Route | Content |
|---|---|
| `/krama` | Every event by epoch and year, a filter, and today's events |
| `/krama/event/[id]` | One event |
| `/krama/timeline` | The deep-time chart |
| `/krama/sources`, `/krama/source/[id]` | The sources by kind, and one source with the events that cite it |
| `/krama/epoch/[id]`, `/krama/domain/[id]`, `/krama/tag/[tag]` | The events of an epoch, a domain or a tag |

**প্রত্নলিপি:**

| Route | Rendering | Content |
|---|---|---|
| `/lipi` | Static | Its tools as cards |
| `/lipi/han`, `/lipi/cuneiform`, `/lipi/bijoy` | Static | The tools above |
| `/lipi/calligraphy`, `/compose`, `/kufic` | Static | The calligraphy tool's three tabs |
| `/api/lipi/calligraphy`, `/api/lipi/calligraphy/bank` | Per request | Shaped text as SVG; the letter bank |
| `/unicode` | Static | The character map |
| `/unicode/[cp]` | Per request | The map open at one character, such as `/unicode/U+0985` |
| `/unicode/inspect` | Static | The inspector; `?text=` fills it in |
| `/unicode/credits` | Static | Sources and licences |

---

## Frontend conventions

### Language, view and theme

- Stored in `localStorage` and applied before first paint as `html[data-lang]`, `html[data-view]` and the `dark` class. Both versions of the content ship in the HTML and CSS hides one, so nothing flashes.
- Use `<T bn="..." en="..." />`, or the classes `lang-bn` and `lang-en`.
- The default view is Detailed; the view classes are `view-simple` and `view-detailed`.

### Writing Bengali

- **Bengali is never bold.** Tiro Bangla has one weight, and faux-bold smears conjuncts, so CSS blocks it. Build hierarchy with size.
- **Each mode shows one language.** No English in brackets inside Bengali.
- **Plain, modern and standard.** Every Bengali string the site shows is everyday Bengali a general reader understands at once: short sentences, one idea each, an example rather than a definition. No dense Sanskritised or scholarly shorthand. Where a Bengali coinage would sound unnatural or obscure, write the familiar English term in Bengali letters (লোগোগ্রাম, ফন্ট, সাইন লিস্ট). Fix old strings when you touch them.
- **Sanskrit is written in Bengali script,** with Vedic accents where the source has them and ৱ for व. Hindi stays in Devanagari, and so does the Devanagari row of a transliteration table.
- **The Unicode section's Bengali** uses transliterated English terms, such as ক্যারেক্টার and ব্লক, so they can be found in Unicode's own documents.

### Fonts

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

### Colours and marks

- **Colours:** use `text-accent` for emphasis, active states and hover (`#4B0101` in light mode, `#E8A79E` in dark), and `text-muted` for secondary text. Both pass AA contrast. Confidence tiers keep their own colours. The stone scale in `tailwind.config.ts` is built on CSS variables, so Tailwind's opacity modifiers, such as `bg-stone-900/40`, have no effect on it; write the colour as `rgba(...)` instead.
- **The mark:** `AncientGlyph` draws 古 as separate strokes and takes its colour from the accent. Its geometry is in `brand/marks.ts`, shared with the link previews and the photocards. `src/app/icon.svg` is the favicon, and `/glyph` is an unlinked review sheet of every state.
- **The logotypes:**
  - `Logotype` is প্রত্নকোষ traced from Old Bengali letterforms, and takes the text colour. Its files are `public/brand/logotype.svg` and `public/brand/glyphs/`.
  - প্রত্নক্রম's and প্রত্নলিপি's (`logotype-krama.svg`, `logotype-lipi.svg`) are drawn by `PillarLogotype` from `brand/pillar-marks.ts`.
  - `LogotypeSerif` is the top bar's: Tiro Bangla's outlines with a hand-drawn hanging ন in place of its modern ত্ন (`public/brand/logotype-serif.svg`).
  - All are drawn from `marks.ts` (brand revision 3, which also thickened ত্ন's mātrā) and `pillar-marks.ts`.
- **The footer's swashes:** three crayon strokes, last in the footer on every page, a CSS background (`.swashes` in `styles/typography.css`). They're `public/brand/three-swashes.svg` on every theme but the inverted one, where they're `three-swashes-white.svg`, the same textures made white by their lightness. Each file carries its textures as WebP.

### Gotchas

- **Tailwind only scans `src/app`, `src/components` and `src/pages`.** Classes written only in `src/lib` won't exist.
- **`src/lib/search` runs in the browser.** Keep filesystem code out of it, and keep the sign table out of client components.

### Project map

```text
data/
  registers/[slug].json                    one file per name; the file name must match the slug
  satellites/transliterations/[slug].translit.json
  satellites/translations/[slug].trans.json
  templates/register.template.json         a blank entry; templates/README.md explains every field
  languages.json                           language codes, names in both languages and families
  terms.json                               Bengali names for languages, periods and families
  unicode-labels.json                      every label in the Unicode section, with the guide's descriptions
  krama/                                   প্রত্নক্রম: events/, sources/, epochs, domains and the words it doesn't use
  today/                                   the homepage's verses and characters of the day, written by scripts/build-today.mts
  shastra-names/                           প্রত্নশাস্ত্র's names to edit by hand
  lipi/                                    প্রত্নলিপি's tables, among them the calligraphy tool's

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
    shastra/                প্রত্নশাস্ত্র: loading, the catalogue, lifelines, scripts, search, photocards
    calendar/               the Bengali, Hebrew and Hijri dates
    moon.ts, moonData.ts    the homepage's moon: the phase worked out, and the day's data fetched
    today.ts                the homepage's picks of the day
    reference/              the language table, abbreviations, Bengali pronunciation key, table checks
    scripts/                script code → CSS class, direction, line height; the scripts with built-in fonts
    fonts/onDemand.ts       Noto families loaded from Google Fonts only when a page needs them
    unicode/                the Unicode section: data loading, search, labels, Han study, the inspector
    cuneiform/, bijoy/      the cuneiform reader's model; the Bijoy converter
    calligraphy/            the calligraphy tool: shaping, the letter bank, square Kufic
    krama/                  প্রত্নক্রম: reading data/krama, its checks (run by npm test), dates, the chart's geometry
    og/                     link-preview images: HarfBuzz-shaped text drawn by resvg
    admin/                  the admin page: sign-in, file access, saving through GitHub on the live site
    submissions/            the request and feedback forms: checks, rate limits, Redis, Telegram alerts
    i18n/                   UI labels and the Bengali terms lookup
    seo.ts, site.ts         page metadata; the site's address, name, its four pillars and two faces, switches, licence and payment details
    format.ts               Bengali digits, date formatting
  app/                      routes; layout.tsx loads the fonts
  components/
    shastra/                the library, contents, reader, jump bar, lifelines and photocards
    entry/                  entry page sections; SimpleEntry.tsx is the Simple view
    unicode/                the Unicode section and প্রত্নলিপি's tools, and the character breakdown and drawer on entry pages
    krama/                  প্রত্নক্রম's lists, chart, source cards and its reading in both languages at once
    admin/                  the entry editor, its etymology cards, preview and language screens
    forms/                  request and feedback forms
    search/                 the pillars' tabs and search, on the homepage and the pillars' pages
    home/                   the homepage's opening, name, the day's row and the moon
    pwa/                    service worker setup and the offline page's saved list
    layout/                 Topbar, PillarMenu, Footer, NavLink, TransitionLink, PageShell, usePageFace
    typography/             ScriptText, EgyptianText, RichText
    brand/                  marks.ts and pillar-marks.ts, the geometry of the 古 mark and the logotypes; AncientGlyph, Logotype, LogotypeSerif, FaceLogotype, PillarLogotype, UnicodeLogo, NotFoundArt
    i18n/, theme/           language and theme switches
  styles/typography.css     script rules, colour tokens, language and view switching
  styles/glyph.css          animation for the 古 mark
  fonts/                    self-hosted fonts: Newsreader (patched), the Noto Serif IPA subset, cuneiform, Mongolian;
                            og/ holds the TrueType fonts the preview images are drawn with; calligraphy/ the calligraphy tool's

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
  suttacentral.mts, tipitaka-bn.mts, confucian-classics.mts, chinese-translations.mts
                                readers for single works, called by build-shastra.mts
  tipitaka-glyphs/              puts back the Bengali Tipiṭaka's lost notes and symbols, from the volumes' PDFs
  build-today.mts               data/today
  build-unicode.mts             npm run unicode: public/unicode from vendor/unicode
  build-unicode-fonts.py        public/fonts/unicode from vendor/fonts
  build-reader-fonts.py         public/fonts/reader from assets/fonts (--report: how much of the texts' Roman and Greek each shows whole)
  build-cuneify-data.mts, build-cuneify-context.mts, build-cuneiform-fonts.py
                                the cuneiform tool's signs, reading model and fonts
  patch-newsreader.py           src/fonts/newsreader-*.woff2: Newsreader with the letters and marks it lacks
  make-app-icons.mjs            the app icons, from the glyph
  fetch-ipa-font.js             regenerates src/fonts/noto-serif-ipa.woff2
  generate-gardiner-signs.py    regenerates gardiner-signs.ts

vendor/                     the sources the scripts build from: Unicode data, Unifont, Last Resort (and on the live site CalliPro's engine)
content/shastra/            প্রত্নশাস্ত্র's built works (see "How a work is built")
content-search/             প্রত্নশাস্ত্র's search index, one .json (chapters, versions) and .tsv.br (folded passages) per work
content-packed/             প্রত্নশাস্ত্র's chapters, Brotli-compressed (<work>/<ref>.json.br)
```

---

## Open items

**To do:**

- Set `GITHUB_URL` in `src/lib/site.ts`, so the footer links to the repository.
- Set `SITE_URL` to the real domain once there is one.
- Write the reference pages a scholarly dictionary needs, such as About and Bibliography.
- প্রত্নশাস্ত্র: a jump bar across works, to go from a passage in one work to the same passage or a related one in another (a Gītā verse to its Bengali commentary, the Tanakh to the Mishnah that cites it).
- প্রত্নশাস্ত্র: translations for the Persian poets and the Dead Sea Scrolls, and better sources for the Buddhist Sanskrit texts.

**Stored or installed but unused:**

- Data fields no page reads: `status`, `has_satellites`, `semantics.mood`, trajectory `immediate_source` and `cultural_prominence`.
- Dependencies: `clsx`, `tailwind-merge`.
- `assets/`: source material, such as fonts, and the texts in `assets/books`. Only `scripts/build-shastra.mts` reads them; the rest wait for later phases.
