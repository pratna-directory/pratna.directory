"use client";

/* eslint-disable @typescript-eslint/no-explicit-any -- the entry is edited as plain JSON */
import { useCallback, useContext, useEffect, useId, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import type { NameRef } from "@/lib/data/catalog";
import { checkEntry } from "@/lib/data/checks";
import { saveEntryAction, type SaveFailure } from "@/lib/admin/actions";
import { ADMIN_PATH } from "@/lib/admin/path";
import EntryPreview from "./EntryPreview";
import EtymologyEditor, { firstStage, StageEditor } from "./EtymologyEditor";
import { LanguageFields, LanguagesProvider } from "./LanguageFields";
import type { LanguageOption } from "@/lib/admin/reference";
import { Plus, Trash2 } from "lucide-react";
import CharacterPicker from "./CharacterPicker";
import {
  Check,
  Choices,
  EditorContext,
  getIn,
  Group,
  JsonBox,
  Lines,
  List,
  NumberField,
  ProblemsContext,
  revealPath,
  Row,
  Select,
  setIn,
  Text,
  YearField,
  type Path,
} from "./fields";

type Options = Array<[string, string]>;
const same = (values: string[]): Options => values.map((value) => [value, value.replace(/_/g, " ")]);

const STATUS = same(["draft", "peer_reviewed", "canonical", "archived"]);
const THEMES: Options = [["inverted", "inverted (#4B0101 screen)"]];
const PART_OF_SPEECH = same(["proper_noun", "noun", "adjective", "compound", "particle", "affix"]);
const NUMBER = same(["singular", "dual", "plural", "collective"]);
const GENDER: Options = [["masculine", "masculine"], ["feminine", "feminine"], ["neuter", "neuter"], ["epicene", "epicene (unisex)"]];
const USAGE_KIND: Options = [
  ["name", "name"],
  ["connector", "connector (like bin or binte)"],
  ["bound", "bound (attaches inside a name, like -al)"],
];
const VARIANT_TYPES = same(["historical", "epigraphic", "poetic", "alternative_standard", "transliteration_variant", "assimilated"]);
const STRESS = same(["primary_initial", "antepenultimate", "penultimate", "ultimate"]);
const CONVERGENCE: Options = [
  ["monogenetic", "monogenetic (one origin)"],
  ["polygenetic_homophone", "polygenetic homophone (several origins)"],
  ["accidental_convergence", "accidental convergence"],
  ["compound", "compound"],
  ["competing_explanations", "competing explanations (rival accounts of one word)"],
];
const ATTESTATION_TYPES = same(["epigraphic", "literary", "quranic", "vedic", "biblical", "administrative", "lexicographic"]);
const RELATIONSHIPS = same(["direct_cognate", "areal_parallel", "semantic_calque", "historical_loan"]);
const MATCH: Options = [["exact", "exact: sounds the same"], ["near", "near: sounds close"]];
const FALSE_STATUS = same(["false_cognate", "accidental_homophone", "folk_etymology", "hypercorrection", "spurious_grammatical_borrowing"]);

const FAILURES: Record<SaveFailure, string> = {
  signed_out: "You've been signed out. Sign in again in another tab, then save.",
  invalid: "This entry can't be saved: its slug doesn't match the page.",
  problems: "Fix the errors listed above first.",
  exists: "An entry with this slug was created meanwhile. Reload to open it.",
  missing: "This entry's file has been deleted or renamed.",
  conflict: "The file changed since you opened it, in a text editor or on GitHub. Copy anything you need from the JSON tab, then reload.",
  read_only: "This site can't save files. On the live site, saving needs Redis (Vercel's Storage tab) to hold saves, and GITHUB_TOKEN and GITHUB_REPO to push them; add them, then redeploy.",
  github: "GitHub refused the save. Check that GITHUB_TOKEN hasn't expired and can write to the repository in GITHUB_REPO.",
  failed: "Saving failed. Check the server's logs.",
};

type Tab = "edit" | "preview" | "json";

/**
 * Stages drawn as a tree, for a word that isn't the name's own origin: a sound-alike's history, or
 * the descent a false etymology claims. Left out until it's added.
 */
function OptionalStages({ path, slugs, title, hint, add }: { path: Path; slugs: string[]; title: string; hint: string; add: string }) {
  const editor = useContext(EditorContext);
  const stages = editor?.get(path);
  if (!editor) return null;
  if (!Array.isArray(stages) || stages.length === 0) {
    return (
      <button type="button" className="inline-flex items-center gap-1 text-sm text-accent hover:underline" onClick={() => editor.set(path, firstStage())}>
        <Plus className="h-4 w-4" /> {add}
      </button>
    );
  }
  return (
    <fieldset className="space-y-2 border border-stone-200 p-3 dark:border-stone-800">
      <legend className="px-1 text-xs text-muted">{title}</legend>
      <p className="text-xs text-muted">{hint}</p>
      <StageEditor path={path} slugs={slugs} />
      <button
        type="button"
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-accent"
        onClick={() => {
          if (window.confirm(`Remove all ${stages.length} stage${stages.length === 1 ? "" : "s"}?`)) editor.set(path, undefined);
        }}
      >
        <Trash2 className="h-4 w-4" /> Remove the stages
      </button>
    </fieldset>
  );
}

export interface EditorProps {
  slug: string;
  initial: any;
  /** The file's fingerprint as it was opened, or null for a new entry. */
  base: string | null;
  slugs: string[];
  publishedSlugs: string[];
  transliterations: any;
  translations: any;
  related: NameRef[];
  /** Language names stages use, with their usual code and script. */
  languageOptions: LanguageOption[];
}

export default function EntryEditor(props: EditorProps) {
  const { slug } = props;
  const [entry, setEntry] = useState<any>(props.initial);
  const [saved, setSaved] = useState(() => JSON.stringify(props.initial));
  const [base, setBase] = useState(props.base);
  const [tab, setTab] = useState<Tab>("edit");
  const [message, setMessage] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const [saving, startSaving] = useTransition();

  const dirty = JSON.stringify(entry) !== saved;
  const context = useMemo(
    () => ({ slugs: new Set([...props.slugs, slug]), publishedSlugs: new Set(props.publishedSlugs) }),
    [props.slugs, props.publishedSlugs, slug]
  );
  const problems = useMemo(() => checkEntry(entry, context), [entry, context]);
  const errors = problems.filter((problem) => problem.level === "error");

  const editor = useMemo(
    () => ({
      get: (path: Path) => getIn(entry, path),
      set: (path: Path, value: any) => setEntry((current: any) => setIn(current, path, value)),
    }),
    [entry]
  );

  const save = useCallback(() => {
    if (saving) return;
    startSaving(async () => {
      const result = await saveEntryAction(slug, entry, base);
      if (result.ok) {
        setEntry(result.entry);
        setSaved(JSON.stringify(result.entry));
        setBase(result.base);
        const { version, updated_at: updated } = result.entry.editorial ?? {};
        setMessage({
          tone: "good",
          text: !result.changed
            ? "Nothing had changed."
            : `Saved: version ${version}, ${String(updated).replace("T", " ").replace("Z", " UTC")}.${
                result.staged ? " It goes live when you press Push on the admin page." : ""
              }`,
        });
      } else {
        setMessage({ tone: "bad", text: FAILURES[result.reason] });
      }
    });
  }, [saving, slug, entry, base]);

  // Ctrl+S or Cmd+S saves, and leaving with unsaved changes asks first.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "s") {
        event.preventDefault();
        save();
      }
    };
    const onLeave = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [save, dirty]);

  const familyIds: Options = (entry.cognate_families ?? [])
    .map((family: any) => family?.id)
    .filter(Boolean)
    .map((id: string) => [id, id]);
  const name = entry.headword?.target_script?.text || entry.headword?.latin_script || slug;
  const idBase = useId().replace(/:/g, "");
  /** Opens the form where a problem is, and brings its field into view. */
  const reveal = (path: Path) => {
    setTab("edit");
    setTimeout(() => revealPath(path), 30);
  };

  return (
    // Fields read the entry, its problems and the language picker's lists from these.
    <EditorContext.Provider value={editor}>
    <ProblemsContext.Provider value={problems}>
    <LanguagesProvider options={props.languageOptions} idBase={idBase}>
      <div className="sticky top-11 z-20 -mx-4 border-b border-stone-200 bg-[var(--color-ground)] px-4 py-2 dark:border-stone-800 sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link href={ADMIN_PATH} className="text-sm text-muted hover:text-accent">
            ← All entries
          </Link>
          <h1 className="min-w-0 flex-1 truncate font-bengali text-xl text-accent">{name}</h1>
          <div role="tablist" className="flex text-sm">
            {(["edit", "preview", "json"] as Tab[]).map((value) => (
              <button
                key={value}
                role="tab"
                type="button"
                aria-selected={tab === value}
                onClick={() => setTab(value)}
                className={`border px-3 py-1 ${
                  tab === value ? "border-accent bg-accent text-[var(--color-ground)]" : "border-stone-300 dark:border-stone-700"
                }`}
              >
                {value === "edit" ? "Edit" : value === "preview" ? "Preview" : "JSON"}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={save}
            disabled={saving || errors.length > 0}
            className="bg-accent px-4 py-1.5 text-sm text-[var(--color-ground)] disabled:opacity-40"
            title={errors.length ? "Fix the errors first" : "Save (Ctrl+S)"}
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
        <p className="mt-1 text-xs text-muted" aria-live="polite">
          {message ? (
            <span className={message.tone === "bad" ? "text-red-700 dark:text-red-400" : "text-accent"}>{message.text}</span>
          ) : null}
          {message && " "}
          {dirty ? "Unsaved changes." : base === null ? "New entry, not saved yet." : "All changes saved."}
          {entry.published === false && " Unpublished: readers can't see it."}
        </p>
      </div>

      {problems.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {problems.map((problem, index) => (
            <li key={index}>
              <button
                type="button"
                onClick={() => reveal(problem.path)}
                title="Show this field"
                className={`text-left hover:underline ${problem.level === "error" ? "text-red-700 dark:text-red-400" : "text-muted"}`}
              >
                {problem.level === "error" ? "Error: " : "Note: "}
                {problem.message}
              </button>
            </li>
          ))}
        </ul>
      )}

      {tab === "preview" && (
        <div className="mt-6">
          <EntryPreview
            entry={entry}
            transliterations={props.transliterations}
            translations={props.translations}
            related={props.related}
            knownSlugs={props.publishedSlugs}
          />
        </div>
      )}

      {tab === "json" && (
        <div className="mt-4">
          <JsonBox
            path={[]}
            label="The whole entry"
            rows={32}
            hint="Everything in the file, for fields the form doesn't have. Changes here show in the form too."
          />
        </div>
      )}

      {/* For marks no keyboard has: types into the field used last, in the form or the JSON. */}
      {tab !== "preview" && <CharacterPicker />}

      <div hidden={tab !== "edit"} className="mt-4">
        <Group title="Publishing" open paths={[["published"], ["status"], ["special_theme"], ["slug"], ["editorial"]]}>
          <Check
            path={["published"]}
            unset
            label="Show to readers"
            hint="When this is off, the entry is left out of search, the Index, links and the sitemap, and its page doesn't exist."
          />
          <Row>
            <Select path={["status"]} label="Status" options={STATUS} />
            <Select path={["special_theme"]} label="Special theme" options={THEMES} hint="Leave blank for the normal theme." />
          </Row>
          <Text path={["editorial", "editorial_notes"]} label="Editorial notes" multiline hint="For you. Not shown on the page." />
          <p className="text-xs text-muted">
            Dates and version are set when you save: {entry.editorial?.version || "new"}
            {entry.editorial?.updated_at ? `, last updated ${String(entry.editorial.updated_at).slice(0, 10)}` : ""}.
          </p>
        </Group>

        <Group title="Name" open paths={[["headword", "target_script"], ["headword", "latin_script"], ["headword", "source_script"], ["headword", "part_of_speech"], ["headword", "grammatical_number"]]}>
          <Row>
            <Text path={["headword", "target_script", "text"]} label="Bengali name" bengali />
            <Text path={["headword", "target_script", "transliteration"]} label="Transliteration (ISO 15919)" />
          </Row>
          <Text path={["headword", "latin_script"]} label="Roman spelling" hint="The plain spelling people type, such as Tansu." />
          <p className="pt-2 text-xs text-muted">Source form</p>
          <Row>
            <Text path={["headword", "source_script", "text"]} label="Form in its own script" />
            <Text path={["headword", "source_script", "transliteration"]} label="Its transliteration" />
          </Row>
          <LanguageFields path={["headword", "source_script"]} keys={{ code: "lang", script: "script" }} />
          <Row>
            <Select path={["headword", "part_of_speech"]} label="Part of speech" options={PART_OF_SPEECH} />
            <Select path={["headword", "grammatical_number"]} label="Number" options={NUMBER} />
          </Row>
        </Group>

        <Group title="Part of a name and gender" paths={[["headword", "name_usage"], ["headword", "gender_usage"]]}>
          <Select path={["headword", "name_usage", "kind"]} label="Kind" options={USAGE_KIND} hint="Blank means a name." />
          <Choices
            path={["headword", "name_usage", "positions"]}
            label="Usual position in a full name"
            options={["first", "middle", "last"]}
            hint="Tick the most common first. Only for names."
          />
          <Row>
            <Text path={["headword", "name_usage", "note", "en"]} label="Note (English)" />
            <Text path={["headword", "name_usage", "note", "bn"]} label="Note (Bengali)" bengali />
          </Row>
          <Row>
            <Select path={["headword", "gender_usage", "primary"]} label="Gender" options={GENDER} />
            <span />
          </Row>
          <Row>
            <Text path={["headword", "gender_usage", "tendency"]} label="Tendency (English)" />
            <Text path={["headword", "gender_usage", "tendency_bn"]} label="Tendency (Bengali)" bengali />
          </Row>
          <Row>
            <NumberField path={["headword", "gender_usage", "distribution", "feminine"]} label="Feminine %" />
            <NumberField path={["headword", "gender_usage", "distribution", "masculine"]} label="Masculine %" />
          </Row>
          <p className="text-xs text-muted">Leave the percentages blank without real figures, and no split shows.</p>
        </Group>

        <Group title="Spellings" paths={[["headword", "orthography"]]}>
          <Text path={["headword", "orthography", "canonical_bn"]} label="Standard Bengali spelling" bengali />
          <List
            path={["headword", "orthography", "variants"]}
            label="Variants, in Bengali script only"
            itemLabel={(item, index) => item?.text || `Variant ${index + 1}`}
            blank={() => ({ text: "", type: "", script: "Beng", note: "" })}
          >
            {(path) => (
              <>
                <Row>
                  <Text path={[...path, "text"]} label="Spelling" bengali />
                  <Select path={[...path, "type"]} label="Type" options={VARIANT_TYPES} />
                </Row>
                <Row>
                  <Text path={[...path, "note"]} label="Note (English)" />
                  <Text path={[...path, "note_bn"]} label="Note (Bengali)" bengali />
                </Row>
              </>
            )}
          </List>
          <List
            path={["headword", "orthography", "confused_with"]}
            label="Can be confused with: other names, in Bengali script"
            itemLabel={(item, index) => item?.text || `Name ${index + 1}`}
            blank={() => ({ text: "", entry_slug: "", note: { en: "", bn: "" } })}
          >
            {(path) => (
              <>
                <Row>
                  <Text path={[...path, "text"]} label="Name" bengali placeholder="শাকিব" />
                  <Text path={[...path, "entry_slug"]} label="Its entry's slug" placeholder="shakib" hint="Links once that entry exists." />
                </Row>
                <Row>
                  <Text path={[...path, "note", "en"]} label="How they differ (English)" placeholder="a different Arabic root" />
                  <Text path={[...path, "note", "bn"]} label="How they differ (Bengali)" bengali />
                </Row>
              </>
            )}
          </List>
          <Lines path={["headword", "orthography", "common_misspellings"]} label="Common misspellings" bengali />
          <Lines
            path={["headword", "orthography", "latin_spellings"]}
            label="Roman spellings people search for"
            hint="One per line. Used in search only, never shown."
          />
        </Group>

        <Group title="Pronunciation" paths={[["phonetics"]]}>
          <Row>
            <Text path={["phonetics", "target", "ipa"]} label="Bengali IPA" placeholder="/t̪an.su/" hint="Dots between syllables." />
            <Select path={["phonetics", "target", "stress"]} label="Bengali stress" options={STRESS} />
          </Row>
          <Row>
            <Text path={["phonetics", "source", "ipa"]} label="Source IPA" placeholder="/tan.su/" />
            <Select path={["phonetics", "source", "stress"]} label="Source stress" options={STRESS} />
          </Row>
        </Group>

        <Group title="Meanings" open paths={[["definitions"]]}>
          {(["bn", "en"] as const).map((language) => (
            <div key={language} className="space-y-4">
              <List
                path={["definitions", language, "lexical"]}
                label={language === "bn" ? "Bengali meanings" : "English meanings"}
                itemLabel={(item, index) => item?.gloss || `Meaning ${index + 1}`}
                blank={(items) => ({ sense_id: items.length + 1, gloss: "", context: "", literal: false })}
              >
                {(path) => (
                  <>
                    <Text path={[...path, "gloss"]} label="Meaning" bengali={language === "bn"} hint="No links here." />
                    <Text path={[...path, "context"]} label="Context" bengali={language === "bn"} />
                    <Check path={[...path, "literal"]} label="Literal" hint="Shows a Literal badge. Leave “literally” out of the meaning." />
                  </>
                )}
              </List>
              <Text
                path={["definitions", language, "cultural_note"]}
                label={language === "bn" ? "Cultural note (Bengali)" : "Cultural note (English)"}
                multiline
                bengali={language === "bn"}
              />
            </div>
          ))}
        </Group>

        <Group title="Search themes" paths={[["semantics"]]}>
          <Text path={["semantics", "primary_domain"]} label="Main domain" placeholder="Dawn & Water" />
          <Lines path={["semantics", "categories"]} label="Categories" />
          <Row>
            <Lines path={["semantics", "tags", "en"]} label="Tags (English)" hint="At least one word here, in the domain or in the categories has to fit a search theme." />
            <Lines path={["semantics", "tags", "bn"]} label="Tags (Bengali)" bengali />
          </Row>
        </Group>

        <Group title="Origin" open paths={[["convergence_type"], ["editorial_verdict"], ["etymological_trajectories"]]}>
          <Select path={["convergence_type"]} label="Kind of origin" options={CONVERGENCE} />
          <Text path={["editorial_verdict", "summary", "en"]} label="Summary (English)" multiline hint="Links: [[marjan|Marjan]]." />
          <Text path={["editorial_verdict", "summary", "bn"]} label="Summary (Bengali)" multiline bengali />
          <EtymologyEditor slug={slug} slugs={props.slugs} />
        </Group>

        <Group title="Attestations" paths={[["attestations"]]}>
          <List
            path={["attestations"]}
            label="Written sources, oldest first"
            itemLabel={(item, index) => item?.source?.title || `Source ${index + 1}`}
            blank={(items) => ({
              id: `ATT-${slug.toUpperCase()}-${String(items.length + 1).padStart(2, "0")}`,
              type: "",
              source: { title: "", title_bn: "", author: "", author_bn: "", reference: "", reference_bn: "", century_ce: "" },
              original_script: "",
              lang: "",
              script: "",
              transliteration: "",
              translations: { bn: "", en: "" },
              lexicographical_comment: "",
              lexicographical_comment_bn: "",
              earliest: false,
            })}
          >
            {(path) => (
              <>
                <Row>
                  <Select path={[...path, "type"]} label="Type" options={ATTESTATION_TYPES} />
                  <YearField path={[...path, "source", "century_ce"]} label="Date" hint="A year such as -1500, or text such as ca. 650 CE." />
                </Row>
                <Row>
                  <Text path={[...path, "source", "title"]} label="Work" />
                  <Text path={[...path, "source", "title_bn"]} label="Work (Bengali)" bengali />
                </Row>
                <Row>
                  <Text path={[...path, "source", "author"]} label="Author" />
                  <Text path={[...path, "source", "author_bn"]} label="Author (Bengali)" bengali />
                </Row>
                <Row>
                  <Text path={[...path, "source", "reference"]} label="Reference" placeholder="6.18.5" />
                  <Text path={[...path, "source", "reference_bn"]} label="Reference (Bengali)" bengali />
                </Row>
                <Text
                  path={[...path, "source", "shastra"]}
                  label="In Pratnashastra"
                  placeholder="rigveda/1/123#4"
                  hint="The passage's place in Pratnashastra, as its address has it: work, chapter, then # and the verse. The reference then links there. Leave empty where the site doesn't have the work."
                />
                <Text path={[...path, "original_script"]} label="Original text" multiline />
                <LanguageFields path={path} keys={{ code: "lang", script: "script" }} />
                <Text path={[...path, "transliteration"]} label="Transliteration" multiline />
                <Text path={[...path, "translations", "en"]} label="Translation (English)" multiline />
                <Text path={[...path, "translations", "bn"]} label="Translation (Bengali)" multiline bengali />
                <Text path={[...path, "lexicographical_comment"]} label="Comment (English)" multiline />
                <Text path={[...path, "lexicographical_comment_bn"]} label="Comment (Bengali)" multiline bengali />
                <Check path={[...path, "earliest"]} label="Earliest known" hint="Shows an Earliest badge. At most one per entry." />
              </>
            )}
          </List>
        </Group>

        <Group title="Cognates and related names" paths={[["cognate_families"], ["cognates_and_parallels"]]}>
          <List
            path={["cognate_families"]}
            label="Groups: the shared word each group of cognates comes from"
            itemLabel={(item, index) => item?.label?.en || item?.id || `Group ${index + 1}`}
            blank={() => ({ id: "", label: { en: "", bn: "" } })}
          >
            {(path) => (
              <>
                <Text path={[...path, "id"]} label="ID" hint="A short name the cognates refer to, such as moon." />
                <Row>
                  <Text path={[...path, "label", "en"]} label="Label (English)" />
                  <Text path={[...path, "label", "bn"]} label="Label (Bengali)" bengali />
                </Row>
              </>
            )}
          </List>
          <List
            path={["cognates_and_parallels"]}
            label="Cognates and parallels"
            itemLabel={(item, index) => [item?.name_bn, item?.term].filter(Boolean).join(" · ") || `Cognate ${index + 1}`}
            blank={() => ({ family: "", name_bn: "", entry_slug: "", lang: "", script: "", term: "", transliteration: "", meaning: "", relationship: "" })}
          >
            {(path) => (
              <>
                <Row>
                  <Text path={[...path, "term"]} label="Word" />
                  <Text path={[...path, "transliteration"]} label="Transliteration" />
                </Row>
                <LanguageFields path={path} keys={{ code: "lang", script: "script" }} />
                <Row>
                  <Text path={[...path, "meaning"]} label="Meaning (English)" />
                  <Text path={[...path, "meaning_bn"]} label="Meaning (Bengali)" bengali />
                </Row>
                <Row>
                  <Select path={[...path, "relationship"]} label="Relationship" options={RELATIONSHIPS} />
                  <Select path={[...path, "family"]} label="Group" options={familyIds} />
                </Row>
                <Row>
                  <Text path={[...path, "name_bn"]} label="As a name, in Bengali" bengali hint="Only if it's a name." />
                  <Text path={[...path, "entry_slug"]} label="Its entry's slug" hint="Links once that entry exists." />
                </Row>
              </>
            )}
          </List>
        </Group>

        <Group title="Notable bearers" paths={[["notable_entities"]]}>
          <List
            path={["notable_entities"]}
            label="People or characters with this name"
            itemLabel={(item, index) => item?.name || `Bearer ${index + 1}`}
            blank={() => ({ name: "", name_bn: "", epithet: "", epithet_bn: "", era: "", description: { en: "", bn: "" } })}
          >
            {(path) => (
              <>
                <Row>
                  <Text path={[...path, "name"]} label="Name" />
                  <Text path={[...path, "name_bn"]} label="Name (Bengali)" bengali />
                </Row>
                <Row>
                  <Text path={[...path, "epithet"]} label="Epithet" />
                  <Text path={[...path, "epithet_bn"]} label="Epithet (Bengali)" bengali />
                </Row>
                <Text path={[...path, "era"]} label="Era" placeholder="ca. 1500 BCE" />
                <Text path={[...path, "description", "en"]} label="Description (English)" multiline />
                <Text path={[...path, "description", "bn"]} label="Description (Bengali)" multiline bengali />
              </>
            )}
          </List>
        </Group>

        <Group title="Sound-alikes and false etymologies" paths={[["sound_alikes"], ["pseudo_etymology"]]}>
          <List
            path={["sound_alikes"]}
            label="Words in other languages that sound like the name, but aren't related to it"
            itemLabel={(item, index) => [item?.forms?.[0]?.text, item?.language].filter(Boolean).join(" · ") || `Sound-alike ${index + 1}`}
            blank={() => ({ language: "", lang: "", script: "", forms: [{ text: "", transliteration: "" }], gloss: { en: "", bn: "" }, match: "", note: { en: "", bn: "" } })}
          >
            {(path) => (
              <>
                <LanguageFields path={path} keys={{ language: "language", code: "lang", script: "script" }} />
                <List
                  path={[...path, "forms"]}
                  label="Forms, in their own script"
                  itemLabel={(form, formIndex) => form?.text || `Form ${formIndex + 1}`}
                  blank={() => ({ text: "", transliteration: "" })}
                >
                  {(formPath) => (
                    <Row>
                      <Text path={[...formPath, "text"]} label="Form" />
                      <Text path={[...formPath, "transliteration"]} label="Transliteration" />
                    </Row>
                  )}
                </List>
                <Row>
                  <Text path={[...path, "gloss", "en"]} label="Meaning (English)" />
                  <Text path={[...path, "gloss", "bn"]} label="Meaning (Bengali)" bengali />
                </Row>
                <Select path={[...path, "match"]} label="How close" options={MATCH} />
                <Row>
                  <Text path={[...path, "note", "en"]} label="Note (English)" multiline />
                  <Text path={[...path, "note", "bn"]} label="Note (Bengali)" multiline bengali />
                </Row>
                <OptionalStages
                  path={[...path, "transmission_path"]}
                  slugs={props.slugs}
                  title="The word's own history"
                  hint="Where this word came from, oldest first, ending in the word itself. Drawn as a tree, like an etymology line."
                  add="Add the word's history"
                />
              </>
            )}
          </List>

          <Text path={["pseudo_etymology", "summary", "en"]} label="False etymologies: summary (English)" multiline />
          <Text path={["pseudo_etymology", "summary", "bn"]} label="False etymologies: summary (Bengali)" multiline bengali />
          <List
            path={["pseudo_etymology", "branches"]}
            label="Wrong claims about where the name comes from"
            itemLabel={(item, index) => [item?.forms?.[0]?.text, item?.claimed_link?.en].filter(Boolean).join(" · ").slice(0, 80) || `Claim ${index + 1}`}
            blank={() => ({
              status: "",
              forms: [{ text: "", transliteration: "" }],
              gloss: { en: "", bn: "" },
              lang: "",
              script: "",
              claimed_link: { en: "", bn: "" },
              verdict: { en: "", bn: "" },
            })}
          >
            {(path) => (
              <>
                <Select path={[...path, "status"]} label="Kind of mistake" options={FALSE_STATUS} />
                <LanguageFields path={path} keys={{ code: "lang", script: "script" }} />
                <List
                  path={[...path, "forms"]}
                  label="Forms, in their own script"
                  itemLabel={(form, formIndex) => form?.text || `Form ${formIndex + 1}`}
                  blank={() => ({ text: "", transliteration: "" })}
                >
                  {(formPath) => (
                    <Row>
                      <Text path={[...formPath, "text"]} label="Form" />
                      <Text path={[...formPath, "transliteration"]} label="Transliteration" />
                    </Row>
                  )}
                </List>
                <Row>
                  <Text path={[...path, "gloss", "en"]} label="Meaning (English)" />
                  <Text path={[...path, "gloss", "bn"]} label="Meaning (Bengali)" bengali />
                </Row>
                <Row>
                  <Text path={[...path, "claimed_link", "en"]} label="What's claimed (English)" multiline />
                  <Text path={[...path, "claimed_link", "bn"]} label="What's claimed (Bengali)" multiline bengali />
                </Row>
                <OptionalStages
                  path={[...path, "transmission_path"]}
                  slugs={props.slugs}
                  title="The path claimed"
                  hint="The descent the claim imagines, oldest first, ending in the name. Drawn as a tree, like an etymology line."
                  add="Add the path claimed"
                />
                <Row>
                  <Text path={[...path, "verdict", "en"]} label="Why it doesn't hold (English)" multiline />
                  <Text path={[...path, "verdict", "bn"]} label="Why it doesn't hold (Bengali)" multiline bengali />
                </Row>
              </>
            )}
          </List>
        </Group>
      </div>
    </LanguagesProvider>
    </ProblemsContext.Provider>
    </EditorContext.Provider>
  );
}
