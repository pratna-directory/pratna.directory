# Plan: four pillars under "pratna"

A plan for review. Nothing here is built yet, apart from step 0 (the merge of the kalrekha site, closed to the public for now) and the ক্রম and লিপি logotypes. The answers to the plan's questions are under Decisions at the end, and the sections above follow them.

## Where things stand

The site has two faces today, set in `src/lib/site.ts` (`FACES`):

| Face | Unit | Address | State |
|---|---|---|---|
| প্রত্নকোষ (Pratnakoṣa) | the name | `/`, `/entry/[slug]`, `/browse`, and the reference pages (`/guide`, `/methodology`, `/pronunciation`, `/languages`, `/abbreviations`, `/revisions`) | Listed. The site's name (`SITE_NAME`) is still প্রত্নকোষ |
| প্রত্নশাস্ত্র (Pratnaśāstra) | the text or verse | `/shastra/...` | Listed as a face (`SHASTRA_LISTED`), but noindex and out of the sitemap |

Beside them, and part of neither, is the Unicode section (`/unicode/...`: the character map, Han study, the cuneiform converter, the text inspector), reached by the "UNi" icon in the top bar.

### Step 0, done: kalrekha is প্রত্নক্রম

The kalrekha site (an Astro site) turned out to be প্রত্নক্রম already: a bilingual register of dated events in Bengal and Bangladesh, from archaeological strata to the present, each written to a strict style (no evaluative words, 8-word headlines, 3-sentence records, every record sourced, disputed figures shown with each source). It has 80 events, 77 sources, 10 epochs and 5 domains. It belongs to প্রত্নক্রম. It touches প্রত্নলিপি only through its evidence (inscriptions, copperplates and coins such as the Mahasthan Brahmi inscription, the Deopara praśasti and the Ilyās Shāh tanka) and through its display faces, Shokuntola and Instrument Serif.

What was merged:

| kalrekha | Now |
|---|---|
| `content/**/*.yaml` | `data/krama/**/*.json` (same fields; `data/krama/README.md` explains them) |
| zod schema, compiler and linter (`src/lib/content`) | `src/lib/krama/checks.ts`, plain TypeScript, run on every file by `npm test` |
| `/{en,bn}/` simple view, `/ledger` | `/krama`: the simple view, with the ledger's filter (words and domain) on it. One address for both languages, through `T` and `html[data-lang]` |
| `/{en,bn}/event/[id]` | `/krama/event/[id]`, with the parallel reading as a switch (`html[data-reading]`). Its title, and nothing else on the page, keeps Shokuntola and Instrument Serif |
| `/{en,bn}/timeline` | `/krama/timeline` |
| `/{en,bn}/epoch`, `/domain`, `/tag`, `/source` | `/krama/epoch/[id]`, `/krama/domain/[id]`, `/krama/tag/[tag]`, `/krama/source/[id]`, and a new list of sources, `/krama/sources` |
| On this day | On `/krama` |

প্রত্নক্রম is closed to the public for now. Its name stays in the footer, but every `/krama` address shows an under-construction page instead: the whole screen red, the mark 古 upside down, and a line in Bengali and English saying it's being built. Someone signed in to the admin page sees the real pages (`KRAMA_OPEN` in `src/lib/site.ts` opens them to everyone). They're noindex and out of the sitemap either way. It isn't a face yet: the homepage's tabs and the top bar's search modes don't offer it.

Left behind, each with a recommendation:

| kalrekha feature | Recommendation |
|---|---|
| Ledger table (`/ledger`, React and zustand) | Drop. `/krama` has its filter; a dense table can come back as a view of `/krama` if it's missed |
| Full-text search (Pagefind) | Drop. `/krama`'s filter reads every record's words. When প্রত্নক্রম becomes a face, the top bar's search sends `?q=` to `/krama`, and the filter starts from it |
| Ctrl K palette | Drop. The top bar's search covers it, and `/` already focuses it |
| Open data (`/api/v1/events.json`, `.csv`, `sources.json`, `epochs.json`) | Bring back later as `/api/krama/...`, built from `getKrama()`, when it's wanted |
| Link-preview image per event | Bring back with the faces work below, drawn like প্রত্নশাস্ত্র's (`src/lib/og`), since the site already shapes Bengali with HarfBuzz |
| Sveltia CMS at `/admin`, GitHub issue forms | Drop. Corrections go through `/feedback`. Editing events could later be a screen of the admin page |
| Its own CI check | Covered by `npm test` |

## The four pillars

| Pillar | Unit | Holds |
|---|---|---|
| প্রত্নশাস্ত্র (Pratnaśāstra) | the text or verse | `/shastra` as it is |
| প্রত্নকোষ (Pratnakoṣa) | the word or name | the dictionary, its reference pages, and the IPA and pronunciation pages |
| প্রত্নক্রম (Pratnakrama) | the date or event | `/krama`, from kalrekha |
| প্রত্নলিপি (Pratnalipi) | the glyph or script | the Unicode section, the scripts registry, and new pages on scripts and type |

## Branding

- **The umbrella is প্রত্ন (pratna), on its own.** `SITE_NAME` becomes প্রত্ন, and each pillar is প্রত্ন and a word: শাস্ত্র, কোষ, ক্রম, লিপি. The manifest's name, the default link preview and the site description move to the umbrella; each pillar keeps its own description for its pages.
- **One mark.** 古 stays the mark of all four, in the top bar and the app icon.
- **The logotype.** `FaceLogotype` already slides প্র and ত্ন and swaps the rest between কোষ and শাস্ত্র. It grows to four endings, and the bare প্রত্ন is the homepage's. The ক্রম and লিপি endings are done (revision 12 of the brand work, in `src/components/brand/pillar-marks.ts`, drawn by `PillarLogotype`, shown on `/glyph`, and as files in `public/brand`: `logotype-krama.svg`, `logotype-lipi.svg` and the glyphs), drawn from the same Old Bengali tables as প্রত্নকোষ's and প্রত্নশাস্ত্র's, at the same height; লিপি's ি rises above the headline, so its frame starts higher.
- **One palette.** Cream and maroon, rose in dark mode, for every pillar. Pillars are told apart by name and by their pages, not by colour.
- **Faces of type.** Tiro Bangla and Newsreader for everything, in every pillar. The one exception is the title of a প্রত্নক্রম event page, in Shokuntola (Bengali) and Instrument Serif (English); the rest of that page is in the site's own faces. No other pillar gets display faces.
- **Address.** `SITE_URL` is `https://pratna.vercel.app`; the domain is pratna.directory. Set `SITE_URL` to it when it's live, and keep the vercel address redirecting.

## Routes

Each pillar has a home at its own prefix. Recommended:

| Pillar | Home | Its pages |
|---|---|---|
| (umbrella) | `/` | The four pillars and the search |
| প্রত্নকোষ | `/kosha` (today's `/browse`), with its search results at `/kosha?q=` | `/entry/[slug]` stays, since entries are the most shared addresses. The reference pages, the IPA chart and the pronunciation key stay where they are and count as প্রত্নকোষ's |
| প্রত্নশাস্ত্র | `/shastra` | as now |
| প্রত্নক্রম | `/krama` | as now |
| প্রত্নলিপি | `/lipi` | the Unicode map and inspector stay at `/unicode/...`, as প্রত্নলিপি's; its other tools and new pages go under `/lipi/...` |

Redirects: `/browse` → `/kosha`, and `/?q=` → `/kosha?q=` (with the filters, `concept`, `sound`, `gender`, `browse`), so shared searches keep working. The homepage keeps the search box; with প্রত্নকোষ's tab chosen it sends readers to `/kosha?q=`.

Moving `/unicode` to `/lipi/unicode` with redirects would be tidier, but its addresses (`/unicode/U+0985`) are made to be shared, and a redirect on each adds nothing for readers. Keep it.

## Navigation

- **Top bar.** The mark, leading home, and the name of the pillar the page is in, which opens a menu of the four (done). After it, that pillar's links:
  - প্রত্নকোষ: সূচি (Index), নির্দেশিকা (Guide), ধ্বনি (Phone), as now
  - প্রত্নশাস্ত্র: গ্রন্থসূচি (Library), as now
  - প্রত্নক্রম: সময়চিত্র (Chart), উৎস (Sources), as now
  - প্রত্নলিপি: ইউনিকোড (Unicode), হান (Han), কীলক (Cuneiform), পরিদর্শক (Inspector)
- **The bar's search** gets four modes in its box (কোষ, শাস্ত্র, ক্রম, লিপি), starting at the page's pillar. On a phone the box already opens over the whole bar, so four fit at 375 px. ক্রম searches `/krama?q=`; লিপি searches the character map (`/unicode?text=` or its name search).
- **The UNi icon** leaves the bar's right side once প্রত্নলিপি is a pillar: the Unicode map is reached through it, and the bar gets room back.
- **Footer.** The four pillars by name, then the reference pages, as now.

## The homepage

The homepage is already a name over a search with the faces as tabs (`NameSearch`, `FaceTabs`). It becomes:

1. প্রত্ন in large letters (the logotype with no ending).
2. Four tabs, one per pillar, centred on the search box, the chosen one inverted. Each tab's box searches its pillar, as কোষ and শাস্ত্র do now; প্রত্নকোষ's results show under it, as now.
3. Under the search, the day's row: the date, then the four pillars side by side, each under its name (linking to its home) with its pick of the day. No counts.

The view transition between the homepage and each pillar's home (`face-hero`, `face-panel`) carries over to all four.

## Between the pillars

The four are worth more linked than side by side:

- **কোষ → শাস্ত্র**: attestations already link to the passage (`source.shastra`).
- **ক্রম → লিপি**: events whose source is an inscription, a copperplate or a coin (`kind`: epigraph, numismatic) link to the script it's written in, on প্রত্নলিপি.
- **ক্রম → শাস্ত্র**: sources that are works in the library (chronicles such as the Ṭabaqāt-i Nāṣirī and the Akbarnāma, if they're added) link to them.
- **কোষ → ক্রম**: a name's bearers (`notable_entities`) with dates can link to the events they're in.
- **লিপি → কোষ**: a character's page lists the entries that use it.

Each needs a field in the data, not a guess from the text.

## প্রত্নলিপি's pages

What প্রত্নলিপি can be beyond the Unicode tools, which lean to Han characters today; the other pillars are about the old Indic and Near Eastern world, and Bengal most of all (2026-12-05).

1. **Its home at `/lipi`, a family tree of scripts.** Aramaic → Kharoṣṭhī; Brahmi → Gupta → Siddham → proto-Bengali → Bengali, Assamese, Tirhuta; Brahmi → Grantha → Tamil, Malayalam; and the Near East's: cuneiform, the hieroglyphs, Phoenician → Hebrew, Syriac, Arabic, Greek. Each script with an আয়ুরেখা, as the library's works have (`Lifeline`): first attested, and in use or not, so a book's age and its script's can be read on one axis. The Unicode tools get a corner of their own there.
2. **Script pages** (`/lipi/beng`, `/lipi/brah`…), on Hyperglot's model (below): letters, rarer letters, marks and numerals, each linking to its `/unicode/U+…` page; for Bengali script, Bengali, Assamese, Manipuri and Sanskrit side by side; notes on typography; which of the site's fonts sets it; the works of প্রত্নশাস্ত্র written in it, and the inscriptions of প্রত্নক্রম.
3. **A letter through time.** ক from Brahmi 𑀓 through the Kushan, Gupta, Siddham and proto-Bengali forms to ক, drawn as a strip. Many of the forms between aren't in Unicode; the Old Bengali tables the logotypes were drawn from are a start. The homepage's character of the day could show its own line instead of one glyph.
4. **An inscription reader.** The Mahasthan Brahmi inscription line by line: each sign, its Unicode Brahmi, its transliteration and a Bengali reading, with a photograph where one can be used. প্রত্নক্রম's event links to it (the ক্রম → লিপি link above); the Deopara praśasti and Ilyās Shāh's coins next.
5. **A converter between scripts.** Text in one Indic script shown in all the others, out of what the library already does (`bengaliToDeva`, `romanToDeva`, `tibetanTo`).
6. **Bengali's own.** A conjunct atlas: every যুক্তাক্ষর, how it's made (ক্ষ = ক + ্ + ষ), how often it's used, and its traditional and its "transparent" forms. The old fraction and money signs (৴ ৵ ৶ ৷ ৸ ৹) and the আনা and গণ্ডা they counted. A short history of the spelling, from Calcutta University's rules of 1936 to Bangla Academy's standard.

Order: 1 and 2, with the Bengali script page, to open প্রত্নলিপি and take off its তৈরি হচ্ছে; then 3 and 4.

Done: **Bijoy ⇄ Unicode** at `/lipi/bijoy`, a page of its own (`src/lib/bijoy/bijoy.ts`, `BijoyTool`), from the MJcdi engine on syzarn.github.io. It finds which way to go by whether the text has Bengali letters, or is told. Unicode → Bijoy was made to round-trip: 38,411 distinct words of the site's Bengali, the Tipiṭaka's translation among them, come back unchanged, but for the Pali ল় and Arabic হ় Bijoy has no glyph for. A র্ typed with its হসন্ত (`i&`) is no longer taken for a reph, nor a র্ in র্য-ফলা after a conjunct (ট্র্যা, বৈচিত্র্য).

## প্রত্নলিপি and Hyperglot

[Hyperglot](https://github.com/rosettatype/hyperglot) (Rosetta Type, Apache 2.0) documents how languages are written, for type design. Four parts of it are taken into `data/lipi/hyperglot`, small and as JSON, with its licence and a NOTICE; `data/lipi/README.md` says what was taken and what was changed, and `src/lib/scripts/hyperglot.ts` reads it (2026-12-05).

1. **How a language's letters are described.** An orthography lists `base` (the letters a reader can't do without), `auxiliary` (rarer ones), `marks`, `punctuation`, `numerals` and `currency`, `design_requirements`, and sometimes `combinations` (conjuncts, most frequent first). প্রত্নলিপি's script pages take this model, with their own data, written in Bengali. A first page could set side by side the letters of Bengali, Assamese, Manipuri and Sanskrit in Bengali script: who has ৰ and ৱ, who ঌ and ৠ, who ড় ঢ় য়.
2. **Seed data for the old languages প্রত্নশাস্ত্র shows**: Akkadian, Sumerian, Egyptian, Linear B, Linear A, Avestan, Sanskrit, Ancient Greek, Latin, Church Slavic, Geʽez and Hebrew, with Assamese and Manipuri for the comparison above (`orthographies.json`). It's a start to check, not data to show: the cuneiform and hieroglyph lists are whole Unicode blocks, not a sign list of the period, and Sanskrit is given in Devanagari only. Hyperglot has no Coptic, Syriac or Aramaic. Its Bengali isn't used (it lacks ড় ঢ় য়, puts the Sanskrit-only ঌ ৠ ৡ ঽ among the base letters, and gives Bengali Devanagari's currency signs).
3. **Two reference tables**: OpenType's language-system tags with their ISO 639 codes (BEN, SAN, PAL, IWR for Hebrew…), and script names to ISO 15924 codes. In use: `fontLanguageOverride` sets `font-language-override` in `ScriptText` where an on-demand font's own `lang` would otherwise choose the language system, so Geʽez in the Ethiopic font (whose `lang` is Amharic's) or Pali in the Sinhala font keeps its own forms where the font has them. Elsewhere the `lang` attribute already chooses it, since browsers map it to the same tags. The registry (`src/lib/scripts/registry.ts`) works by script, not language, so it's unchanged.
4. **Notes for type designers** (`design-requirements.json`, by script, Latin's and Cyrillic's left out), to show on the script pages as typography notes: Sanskrit in Devanagari wants other forms of र ल श ५ ८ ९ than Hindi, as Marathi and Nepali do of theirs; Bengali script needs mark positioning and conjunct ligatures; Tamil treats க்ஷ and ஸ்ரீ as letters of their own.

Planned uses:

- **Check the site's fonts with Hyperglot's own tool**, in development only, never in the build: `pip install hyperglot`, then `hyperglot -s all -o all --validity preliminary <font>` on each font in `src/fonts` and the on-demand ones, to list the languages each can set and, with `hyperglot-report --report-missing 3`, what each lacks. The script pages could say which of the site's fonts sets the script, and which languages in it.
- **The script pages' tables** of base and auxiliary letters, marks and numerals, each character linking to its `/unicode/U+…` page, once checked against an edition or a grammar.
- **Missing languages**: Coptic, Syriac, Aramaic, Pali, Old Persian, Ugaritic, Gothic and the Brahmi of the inscriptions need their own lists, written here.

## In the code

1. `src/lib/site.ts`: `FACES` gets `krama` and `lipi`; `faceOf` reads all four prefixes (and `/unicode` as লিপি); `SHASTRA_LISTED` becomes one `LISTED` set, so a pillar can be built and checked before it's offered. `KRAMA` and `inKrama`, added for step 0, go.
2. `Topbar.tsx`: `NAV`, `PLACEHOLDERS`, `LABELS` and `MODES` get the two new faces; the krama special case goes.
3. `usePageFace.ts` and `NameSearch.tsx`: `?face=` takes all four; `FaceTabs` lays out four.
4. `FaceLogotype.tsx` and `marks.ts`: the two new endings and the bare প্রত্ন.
5. `src/app/page.tsx`: the pillar panels.
6. `sitemap.ts` and each pillar's robots: listed pillars go into the sitemap and are indexed. প্রত্নক্রম waits until `KRAMA_OPEN` is on, and the under-construction page goes then (`src/components/krama/UnderConstruction.tsx`, and `kramaShown` in `src/lib/krama/shown.ts`, which each `/krama` page asks first).
7. `src/lib/og`: a card for প্রত্নক্রম's events and one for প্রত্নলিপি; the site's default card says প্রত্ন.
8. `KramaFilter`: read `?q=` on load, so the bar's search can send readers to it.

## Order

1. Branding and the faces' code (steps 1–4 above), with ক্রম and লিপি built but not yet in `LISTED`, and প্রত্নকোষ's move to `/kosha`.
2. The homepage (step 5).
3. প্রত্নলিপি's home page at `/lipi`, gathering the Unicode tools, and its first script page (Bengali, or Brahmi as the Mahasthan inscription has it).
4. Link previews (step 7) and the links between pillars, one pair at a time.
5. List each pillar (step 6) once its pages are checked.

## Decisions

Answers to this plan's questions (2026-12-05):

1. **The umbrella name** is প্রত্ন on its own.
2. **প্রত্নকোষ's home** is `/kosha`, with its search results there too (`/kosha?q=`), and the old addresses redirected.
3. **Shokuntola and Instrument Serif** are প্রত্নক্রম's alone, and only for an event page's title. Done: the rest of the event page is back in the site's faces.
4. **The IPA chart and the pronunciation key** stay with প্রত্নকোষ.
5. **প্রত্নক্রম isn't indexed yet.** Its name shows, but opening it shows the under-construction page. Done, as described under step 0.

Done since (2026-12-05):

- **প্রত্নকোষ is at `/kosha`**: its index, and its search's results at `/kosha?q=` (`NameSearch` with `listing`). `/browse` and the homepage's old searches (`/?q=`, `concept`, `sound`, `gender`, `browse`) redirect there (`next.config.ts`). The homepage keeps its tabs; a search in প্রত্নকোষ's bar goes on at `/kosha`, as does the top bar's.
- **The umbrella is প্রত্ন**: `SITE_NAME`, the manifest, the default title, the default link preview (古 and প্রত্ন), the footer's name and the site description (`SITE_DESCRIPTION`; প্রত্নকোষ's own is `KOSHA_DESCRIPTION`, for its page and its entries). Page titles end in their pillar's name (সূচি — প্রত্নকোষ, ঋগ্বেদ — প্রত্নশাস্ত্র), or in প্রত্ন on pages of no pillar yet (the Unicode pages, feedback, not found).

- **The homepage is built**: প্রত্ন over four tabs, one per pillar, the name taking each tab's ending; with no tab chosen the box searches all of them. Under it a door to each pillar, without counts, and in place of a single "today's pratna", four cards: today's name, verse, event and character, each on its own (the event waits for `KRAMA_OPEN`). A first visit opens with 古 pulling back from inside its box to the middle of the screen, then flying to its place at the top left. The under-construction page's upside-down mark is now 古 itself, not the logotype. The README's homepage paragraph has the details.
- **The homepage, reworked**: the pillar cards and the four day cards repeated the tabs, so they became one row, an almanac's: আজ with the weekday and the Bengali and Gregorian dates, then the four pillars side by side, each under its name with its pick of the day (the verse leads). প্রত্নক্রম's column is its name and তৈরি হচ্ছে. The name, tabs and search fill the first screen. The tabs are plain words, the chosen one filled.
- **প্রত্নশাস্ত্র comes first** everywhere the pillars are listed: the tabs, the day's row, the top bar's search modes, the all-pillar search's results, the site description and the app's shortcuts.
- **The top bar's name opens the four pillars** (`PillarMenu`): the page's pillar filled, the ones being built marked. The mark alone leads home. The Unicode pages are named প্রত্নলিপি.
- **The day's row has the Hebrew date** beside the Bengali and the Gregorian.

- **প্রত্নলিপি and প্রত্নক্রম have homes like the other two**: `/lipi` and `/krama` open with the pillar's name, the four tabs and its bar (`NameSearch` docked), and the লিপি tab and the top bar's menu lead to `/lipi`, not `/unicode`. `/lipi` lists the tools as cards, each with its mark: UNi, the character 古, 𒌌, and `cÖZœ` (প্রত্ন in Bijoy). `/krama`, while closed, shows the under-construction notice under its tabs instead of the red screen; its other pages keep the red one. The tools are pages of their own, at `/lipi/han`, `/lipi/cuneiform` and `/lipi/bijoy` (the old `/unicode/rsindex`, `/unicode/cuneify` and `/unicode/bijoy` redirect, queries and all): each has its own name, and only the Unicode map and the inspector share the name ইউনিকোড and the tabs between them (`UnicodeFrame`); the Unicode section's titles end in প্রত্নলিপি. The homepage's ক্রম tab shows the same notice as `/krama`, in place of the red bar.

Next: `/lipi`'s family tree of scripts and the first script page (items 1 and 2 under প্রত্নলিপি's pages), with the tools as a corner of it.
