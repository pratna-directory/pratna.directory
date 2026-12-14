# প্রত্নক্রম's records

প্রত্নক্রম (Pratnakrama), the register of Bengal and Bangladesh at `/krama`, is read from these files. They came from its own site (an Astro site, where they were YAML) and are now JSON, like the rest of `data/`.

```
data/krama/
  domains.json          the domains: the filter on /krama and the chart's lanes
  epochs.json           the epochs, which tile the timeline without gaps
  events/<id>.json      one file per event; the file name is its id
  sources/<id>.json     one file per source; the file name is its id
  banned-terms.json     the words the register doesn't use
```

`npm test` checks every file (`src/lib/krama/checks.test.ts`): errors fail it; warnings and notes are for an editor to look at, and `compileContent` and `lintContent` in `src/lib/krama/checks.ts` list them. A file with an error is left off the pages. The pages are built ahead, so a change shows after `npm run build`, or on reload under `npm run dev`.

## An event

```json
{
  "id": "surrender-dec-16-1971",
  "date": {
    "start": { "year": 1971, "month": 12, "day": 16 },
    "display": { "en": "16 December 1971", "bn": "১৬ ডিসেম্বর ১৯৭১" }
  },
  "domain": "conflict_society",
  "tags": ["instrument-of-surrender", "liberation-war"],
  "headline": { "en": "…", "bn": "…" },
  "record": { "en": "…", "bn": "…" },
  "sources": ["instrument-of-surrender-1971"]
}
```

| Field | Holds |
|---|---|
| `id` | Lowercase kebab-case, the file's name. It's the page's address (`/krama/event/<id>`), so it never changes |
| `date.start`, `date.end` | `year`, and `month` and `day` if known. Years use historical numbering: `-450` is 450 BCE, and there's no year 0. BCE dates have no month or day. Dates are checked against the calendar. `end` makes a range; the event is placed by `start` |
| `date.approx` | `true` for an estimate: "c.", a radiocarbon range, a regnal attribution |
| `date.display` | The date as readers see it, in both languages. Keep it in step with `start` and `end` |
| `domain` | An id from `domains.json` |
| `tags` | Kebab-case words, shown as written in both languages |
| `headline` | Who did what, in 8 words at most |
| `record` | Actors, actions, places, figures and outcomes, in 3 sentences at most |
| `sources` | Ids from `sources/`; the first is the primary source |
| `sourceLine` | A short reference; the primary source's title if there's none |
| `excerpt` | The source's own words (`text`), and what language it's in (`language`). Exempt from the word list |
| `outcomes` | What came of it, as `{ "en": [...], "bn": [...] }`, the same number in both |
| `disputed` | Figures the sources disagree on: a `metric` and two `claims` at least, each a `source` and a `figure` |

## A source

```json
{
  "id": "instrument-of-surrender-1971",
  "kind": "instrument",
  "title": { "en": "…", "bn": "…" },
  "verified": false
}
```

`kind` is one of: constitution, statute, gazette, proceedings, executive-order, military-order, instrument, judgment, report, census, speech, broadcast, press, chronicle, epigraph, numismatic, excavation, archive-record, other. `authority` (who signed or issued it), `repository` (where the original is held), `catalogNumber`, `url` (a digitised copy) and `citation` are optional.

Set `verified` to `true` only after someone has checked the title, the catalogue number and the repository against the holding institution or a published edition, and say who and how in `verificationNote`. Every source starts unchecked. One source is one document: if a title names two joined by a semicolon, split them.

## What the checks look for

Errors: a missing, misspelt or extra field, a wrong type or an impossible date (`schema`); an id that isn't the file's name (`filename`); a repeated id, or a domain or source that doesn't exist; epochs with a gap between them, or an event outside every epoch; a word from `banned-terms.json` in a headline, record, outcome or metric (`banned-term`); disputed figures from fewer than two sources.

Warnings: a headline over 8 words or a record over 3 sentences; a figure of 100 or more in one language and not the other (`parity-numbers`, which reads Bengali digits and হাজার, লক্ষ, কোটি); a Bengali record much shorter or longer than the English; a different number of outcomes in each language; a source no event cites; a plain `http://` address.

Notes: unchecked sources, sources whose title names two documents, and a different number of sentences in each language.

English words in `banned-terms.json` match whole words in any case; Bengali ones match anywhere, since Bengali joins its endings on. A proper name that contains one (the Agartala Conspiracy Case) goes in its `allow` list.
