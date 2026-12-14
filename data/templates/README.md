# Writing a new entry

The easiest way is the admin page, কোষাধ্যক্ষ, at `/koSAdhyakSa` (capitals matter), with the dev server running (`npm run dev`). Sign in with the password in `.env.local`, where each `$` has to be written `\$`, type the new entry's slug and fill in the form. It runs the same checks as `npm test` as you type, shows a preview of the real page, and dates the entry when you save. New entries start unpublished. Etymology lines have their own cards, with the confidence score and a drawing of the line as you edit. A stage built from parts shows them as tiles, and each part opens on its own, with a trail back up, however deep the parts go. Choosing compound as the kind of origin offers to set up one line per part. Every part of an entry has a form now, including hieroglyph details, sound-alikes and false etymologies. A problem shows at its own field, closed sections count the errors inside them, and clicking a problem in the list opens the way to its field. Any etymology line can be switched to JSON, and the JSON tab shows the whole file.

To write the file by hand instead:

1. Copy `register.template.json` to `data/registers/[slug].json`, where `slug` is the entry's ASCII name in lowercase, such as `marjana`.
2. Set `slug` to the same name, then fill in what you have.
3. Leave anything else blank, or delete it. Blank fields and blank list items don't show on the page.
4. To add more items to a list, copy its item. This applies to senses, stages, trajectories, attestations, cognates and so on.
5. Run `npm test`, which dates the new file and then checks it.

A page shows even when nearly everything is blank, but it needs `headword.target_script.text` and `headword.latin_script` to look like an entry and to appear in search and the Index. `npm test` passes once these are filled in:

- `slug`, matching the file name
- `phonetics.target.ipa` and `phonetics.source.ipa`
- at least one word in `semantics` that fits a Concept theme, listed in `src/lib/search/concepts.ts`

## Fields with fixed options

| Field | Options |
|---|---|
| `status` | `draft`, `peer_reviewed`, `canonical`, `archived` |
| `special_theme` | `inverted` for the `#4B0101` screen. Leave blank for the normal theme. |
| `part_of_speech` | `proper_noun`, `noun`, `adjective`, `compound`, `particle`, `affix` |
| `name_usage.kind` | `name` (blank means this too), `connector` (its own word between names, like bin or binte), `bound` (attaches inside a name, like -al) |
| `name_usage.positions` | `first`, `middle`, `last`, most common first. Only for `name`. |
| `grammatical_number` | `singular`, `dual`, `plural`, `collective` |
| `gender_usage.primary` | `masculine`, `feminine`, `neuter`, `epicene` (unisex) |
| `orthography.variants[].type` | `historical`, `epigraphic`, `poetic`, `alternative_standard`, `transliteration_variant`, `assimilated` (like -ul or -ur for -al) |
| `phonetics.*.stress` | `primary_initial`, `antepenultimate`, `penultimate`, `ultimate` |
| `attestations[].type` | `epigraphic`, `literary`, `quranic`, `vedic`, `biblical`, `administrative`, `lexicographic` |
| `convergence_type` | `monogenetic` (one origin), `polygenetic_homophone` (several origins), `accidental_convergence`, `compound`, `competing_explanations` (one word, rival accounts of how it formed) |
| `etymological_trajectories[].status` | `primary_valid`, `valid_independent`, `valid_independent_remote`, `folk_conflation`, `spurious_grammatical_borrowing`, `compound_element`, `traditional_analysis`, `variant_route` (how some spellings arrived) |
| `criteria.phonological_regularity` | `regular`, `conditioned_shift`, `irregular`, `ad_hoc` |
| `criteria.attestation_status` | `contemporary_epigraphic`, `classical_textual`, `reconstructed_only`, `unattested` |
| `criteria.morphological_integrity` | `standard_derivation`, `analogical_extension`, `corrupted_stem` |
| `confidence.consensus_level` | `unanimous`, `majority_accepted`, `competing_hypotheses`, `universally_rejected` |
| `sound_alikes[].match` | `exact`, `near` |
| `pseudo_etymology.branches[].status` | `false_cognate`, `accidental_homophone`, `folk_etymology`, `hypercorrection`, `spurious_grammatical_borrowing` |
| `cognates_and_parallels[].relationship` | `direct_cognate`, `areal_parallel`, `semantic_calque`, `historical_loan` |

## Fields with a particular format

- **`lang`, `lang_iso`:** a code from `data/languages.json`, such as `ar`. Add a new language there or on the admin page's Languages screen, or `npm test` fails.
- **`script`, `script_iso`:** an ISO 15924 script code such as `Beng`, `Latn`, `Arab`, `Deva`, `Grek`, `Xsux` (cuneiform) or `Ugar`, with capitals as shown. Each has its own font, chosen automatically; Persian and Urdu always get Nastaliq. A code with no font gets a note in the admin editor and fails `npm test`; to add a script, give it a Google Fonts family in `src/lib/fonts/onDemand.ts`.
- **`language`, `linguistic_phylum`:** English names. Add a Bengali version to `data/terms.json` or on the admin page's Languages screen, which lists the names still missing one. Otherwise Bengali mode shows the English. Write the phylum as `Indo-European -> Indo-Iranian -> Iranian`.
- **`created_at`, `updated_at`, `version`, `content_hash`:** leave these blank. `npm test` fills them in, and `npm run stamp` does only that. After that they update themselves whenever the entry or its satellite files change, but not for changes in layout or blank fields. The version goes up by one at the end, once per day with edits: 1.0.0, then 1.0.1. For a bigger revision, set `version` yourself, such as `1.1.0` or `2.0.0`, after running `npm test`.
- **`century_ce`:** a year such as `1400` or `-1500`, without quotes, or text such as `"ca. 650 CE"`.
- **`distribution`:** percentages without quotes, such as `98` and `2`. Leave them blank if you have no figures, and no split shows.
- **`primary_trajectory_id`:** the `id` of the main etymology line. Leave it blank for a compound.

## Entry options

- **Spellings:** `variants` and `common_misspellings` take Bengali script only, and a test enforces it. Put Roman spellings people might search for in `latin_spellings`, which is never shown.
- **Can be confused with:** list other names people mix this one up with in `orthography.confused_with`, such as `শাকিব` on সাকিব's entry, in Bengali script. Set `entry_slug` to its entry's slug, even before that entry exists, and it becomes a link once it does. `note` says how the two differ. It shows at the top of both views.
- **A sound-alike's or false etymology's tree:** set `transmission_path` on a `sound_alikes` item, or on a `pseudo_etymology.branches` item, with stages just like an etymology line's, parts included. For a sound-alike it's the word's own history, ending in the word. For a false etymology it's the descent the claim imagines. Leave it out if there's nothing to draw.
- **Cognates that are names:** set `name_bn` to the name in Bengali and `entry_slug` to the slug its entry will have, even if it doesn't exist yet. It becomes a link as soon as the entry is added, and the new entry shows this one under "Other related names" without any edit.
- **Grouping cognates:** add a `cognate_families` item for each shared word, then set `family` on each cognate to its `id`. Names come first in each group.
- **Literal meaning:** set `literal` to `true` on a sense, in each language, and write only the meaning in `gloss`, without "literally". It shows a Literal badge in front of the meaning.
- **Links into প্রত্নশাস্ত্র:** where the site has the work an attestation quotes, set `source.shastra` to the passage as the reader's address has it: the work, its chapter, then `#` and the verse (`rigveda/1/123#4`, `quran/69#21`, `tanakh/gen/17#15`, `caryapada/28#5`). The reference then links there. Saving and `npm test` check that the chapter and verse exist. Leave it empty otherwise.
- **Earliest attestation:** set `earliest` to `true` on the oldest known attestation, at most one per entry. It's your call and isn't worked out from the dates, because the oldest source listed isn't always the oldest known.
- **Link to another entry:** write `[[marjan|মারজান]]` in prose such as a summary, or set `linked_entry` to `marjan` on a stage. Keep links out of a sense's `gloss`.
- **Root:** set `root` to `true` on a stage whose form is a root: a Semitic consonantal root such as `س-م-ر` or `*ś-r-r`, or a Sanskrit root such as `গম্` (√gam). It's drawn boxed and labelled ধাতু, and the simple view shows it even when it's a starred reconstruction or sits inside a part.
- **Uncertain step:** set `uncertain_link` to `true` on a stage if the step leading into it is a guess.
- **A form built from parts:** set `parts` on a stage. Each part is a list of stages, oldest first, whose last stage is the form that joined. A stage inside a part can have its own `parts`. Copy the inner list for another part.
- **A part that disappeared:** set `lost` to `true` on the part's last stage. It's struck through, with a dashed branch.
- **Compound:** set `convergence_type` to `compound` and give each part its own etymology line, in order, with the status `compound_element`.
- **Unpublished:** set `published` to `false` to keep an entry from readers while it's unfinished. It's left out of search, the Index, links and the sitemap, and its page doesn't exist. Blank or `true` shows it.
- **Satellites:** set `has_satellites` to `true` only if you add the matching files in `data/satellites`.
