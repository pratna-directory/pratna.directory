# Plan: the library's contents page (/shastra)

## The problem

The contents page lists 58 works (and growing) as one column, in the order they were written, with shelves (Veda, Avesta, Gilgameš, the Bible's versions, the Talmud, Nāgārjuna) placed where their earliest work falls. To find one work a reader has to know roughly when it was written and scroll past everything before it. Each card is tall: original title, title, author and date, every version's name, the chapter count. On a phone the list runs to dozens of screens.

## Aims

1. Find a known work in one or two steps, without knowing its date.
2. Browse by what people usually mean: a tradition ("Buddhist texts"), a language ("what's in Sanskrit"), or an age.
3. Keep the chronological view, which is the page's idea, as one of the views.
4. Stay light: no new data to build, nothing client-side that the page doesn't need.

## Design

### 1. Tradition is the default grouping

Each work gets a tradition. These live in a hand-kept map in `src/lib/shastra/catalogue.ts`, by slug: it's a presentation choice, so it isn't written into work.json and a rebuild isn't needed. The traditions, in this order:

| Tradition | Works |
|---|---|
| বৈদিক ও হিন্দু (Vedic and Hindu) | The Veda shelf, Rāmāyaṇa, Mahābhārata |
| বৌদ্ধ (Buddhist) | Tipiṭaka, Nāgārjuna's shelf, Caryāpada |
| ইহুদি-খ্রিস্টান (Judeo-Christian) | The Hebrew Bible shelf (Tanakh, Septuagint, Samaritan Pentateuch, Targums, Peshitta, Vulgate, Geʿez Bible) and the New Testament |
| ইহুদি (Jewish) | Mishnah, the Talmud shelf, Mishneh Torah, Guide for the Perplexed |
| ইসলাম (Islam) | Qurʾān |
| জরথুস্ত্রীয় (Zoroastrian) | The Avesta shelf |
| মেসোপটেমীয় (Mesopotamian) | Gilgameš shelf, Enūma eliš, the three wisdom texts |
| চীনা (Chinese) | Analects, Mengzi (Confucian); Daodejing, Zhuangzi, Liezi (Daoist) |
| শিখ (Sikh) | Guru Granth Sahib |
| তামিল (Tamil) | Tolkāppiyam, Tirukkuṟaḷ |
| শাস্ত্র ও বিদ্যা (Learned works) | Aṣṭādhyāyī |

Inside a tradition, shelves and works keep today's rules: chronological, with shelves where their earliest work falls. A test fails when a listed work has no tradition, so a new work can't drop out of the page.

### 2. An index at the top

Under the heading goes a compact index: one sharp rectangular button per tradition, with its count (বৌদ্ধ ৮). Clicking one jumps to that section. On a phone the buttons scroll sideways in one row, and they stick under the header while the list scrolls. The section in view is the inverted (selected) button.

### 3. Three views, one list

A row of view buttons: ঐতিহ্য (tradition, the default), কাল (age: today's single timeline, under era headings such as "before 1000 BCE", "1000–500 BCE", "500 BCE–0", "0–500 CE", "after 500"), and ভাষা (language of the original: Sanskrit, Pali, Hebrew, Aramaic, Greek, Classical Chinese…). Each language heading carries a sample of its script, as the cards' original titles do. The view goes in the address (`/shastra?view=age`), so it can be linked, and the page stays server-rendered: each view is the same cards, grouped differently.

### 4. A filter box

A filter box goes above the index. Typing narrows the cards at once by the Bengali, English or original title, the shelf's title, and the tradition. It ignores diacritics, so "rigveda", "ṛgveda" and "ঋগ্বেদ" all find the Ṛgveda (reuse `shastra-names`' data). This is a small client component over the works' names, which the page already has. It is not the full-text search, which stays in the header. When nothing matches, it offers that search for the same words.

### 5. Shorter cards

A card becomes two lines:

- the original title and the title;
- the author · date · chapter count.

The versions' names move into the card's tooltip and into the work's own page, which lists them already. Shelves open by default in the tradition view. In the age and language views they fold (`<details>`) to their heading with a count, since there they'd repeat.

### 6. Unchanged

- The shelves' missing-text notes (the Jaiminīya, the Geʿez gaps).
- Within-work links (the Gītā, khila).
- Breadcrumbs, and the work pages themselves.

## Steps

1. **Catalogue.** Add `src/lib/shastra/catalogue.ts` (traditions, their order and names, the slug map, language headings), with a test that every listed work has a tradition.
2. **Split the page.** Divide `src/app/shastra/page.tsx` into `arrange` by view (tradition / age / language, with the shelf logic shared), `WorkCard` (made compact), and `ShelfBlock`.
3. **Index and views.** Add the index, sticky on a phone, highlighting the section in view (IntersectionObserver), and the view buttons, read from `searchParams`.
4. **Filter box.** Add the filter box (client), over the cards' names.
5. **Check in the browser.** Desktop and phone, the three themes, the English mode.
6. **Docs.** Update the README's paragraph on the library's order, and docs/shastra-notes.md.

## Settled, and built

- The Bible and its ancient versions (the Hebrew Bible shelf) and the New Testament go under **ইহুদি-খ্রিস্টান (Judeo-Christian)**, the Bible both traditions share. **ইহুদি (Jewish)** keeps the rabbinic works: the Mishnah, the Talmud, the Mishneh Torah, the Guide.
- The Caryāpada goes under Buddhist.
- The page opens on the tradition view.
- The cards' second line counts the versions instead of naming them (the work's page names them), rather than a tooltip, which can't be bilingual.
- The language headings carry no sample of their script: the cards' original titles already show it.
