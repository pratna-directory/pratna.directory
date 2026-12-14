"use client";

/* eslint-disable @typescript-eslint/no-explicit-any -- the lines are edited as plain JSON */
import { useContext, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Braces, ChevronRight, Copy, Plus, Star, Trash2 } from "lucide-react";
import type { EtymologicalTrajectory } from "@/types/pratnakosha";
import {
  ATTESTATION_WEIGHTS,
  CONSENSUS_WEIGHTS,
  deriveConfidence,
  hasEvidence,
  MORPHOLOGY_WEIGHTS,
  ONOMASTIC_PRECEDENT_POINTS,
  PHONOLOGY_WEIGHTS,
} from "@/lib/linguistics/confidence";
import { pruneBlanks } from "@/lib/data/prune";
import { bnTerm } from "@/lib/i18n/terms";
import ScriptText from "@/components/typography/ScriptText";
import { ConfidenceMeter } from "@/components/entry/Meters";
import FormText from "@/components/entry/FormText";
import { STATUS_LABELS, Trajectory } from "@/components/entry/EtymologicalTrajectoryTree";
import { PreviewBoundary } from "./EntryPreview";
import {
  Check,
  EditorContext,
  Field,
  JsonBox,
  Lines,
  pathKey,
  ProblemCount,
  ProblemNotes,
  ProblemsContext,
  Row,
  Select,
  startsWith,
  Text,
  useProblems,
  type Path,
} from "./fields";
import { LanguageFields, LanguagesLink, missingBengali } from "./LanguageFields";

const INPUT =
  "w-full border border-stone-300 bg-[var(--color-ground)] px-2 py-1.5 text-sm focus:border-accent dark:border-stone-700";
const ICON_BUTTON =
  "inline-flex h-8 w-8 items-center justify-center text-muted hover:text-accent disabled:opacity-30 disabled:hover:text-muted";
const TEXT_BUTTON = "inline-flex items-center gap-1 text-sm text-muted hover:text-accent";

/** The options of a weights table, labelled with their points. */
const weighted = (weights: Record<string, { en: string; points: number }>): Array<[string, string]> =>
  Object.entries(weights).map(([value, { en, points }]) => [value, `${en} (${points})`]);

const STATUSES: Array<[string, string]> = Object.entries(STATUS_LABELS).map(([value, { en }]) => [value, `${en} (${value})`]);

function useEditor() {
  const editor = useContext(EditorContext);
  if (!editor) throw new Error("EtymologyEditor needs an EditorContext");
  return editor;
}

/** What every stage editor needs from the line around it. */
interface Shared {
  slugs: string[];
  /** Opens a part, given the path of its list of stages, in place of the line's own stages. */
  openPart: (path: Path) => void;
}

const blankStage = (order: number) => ({
  stage_order: order,
  language: "",
  lang_iso: "",
  script_iso: "",
  form: "",
  transliteration: "",
  ipa: "",
  period: "",
  gloss: "",
  gloss_bn: "",
});

/** A stage inside a part. Parts aren't numbered, and have no period of their own. */
const blankPartStage = () => ({ language: "", lang_iso: "", script_iso: "", form: "", transliteration: "", ipa: "", gloss: "", gloss_bn: "" });

const blankLine = (id: string, status = "") => ({
  id,
  status,
  classification_label: { en: "", bn: "" },
  confidence: {
    criteria: { phonological_regularity: "", attestation_status: "", morphological_integrity: "", onomastic_precedent: false },
    consensus_level: "",
  },
  linguistic_phylum: "",
  root_family: "",
  root_family_gloss: { en: "", bn: "" },
  reconstructed_root: "",
  reconstructed_root_gloss: { en: "", bn: "" },
  immediate_source: "",
  transmission_path: [blankStage(1)],
  cultural_prominence: "",
  caveat: { en: "", bn: "" },
});

/** Stages are numbered by their place in the list, so moving one never leaves the numbers out of step. */
const renumber = (stages: any[]) => stages.map((stage, index) => ({ ...stage, stage_order: index + 1 }));

/** What a stage is called in a trail or a tile: its form, or failing that its language. */
const stageName = (stage: any, index: number) => stage?.form || stage?.language || `Stage ${index + 1}`;

/** The language family as steps: typed with > between them, stored with -> as the entries write it. */
function FamilySteps({ path }: { path: Path }) {
  const { get, set } = useEditor();
  const stored: string = get(path) ?? "";
  const steps = stored.split("->").map((step) => step.trim()).filter(Boolean);
  return (
    <Field
      label="Language family, from the top down, with > between steps"
      hint={
        steps.length > 0 && (
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
            {steps.map((step, index) => (
              <span key={index}>
                {index > 0 && "› "}
                {missingBengali(step) ? (
                  <span title="No Bengali name yet" className="text-red-700 dark:text-red-400">
                    {step}*
                  </span>
                ) : (
                  <span className="font-bengali">{bnTerm(step)}</span>
                )}
              </span>
            ))}
            {steps.some(missingBengali) && (
              <span>
                * no Bengali name yet: <LanguagesLink>add it</LanguagesLink>
              </span>
            )}
          </span>
        )
      }
    >
      <input
        value={stored.replace(/\s*->\s*/g, " > ")}
        placeholder="Indo-European > Indo-Iranian > Indo-Aryan"
        className={INPUT}
        onChange={(event) => set(path, event.target.value.replace(/\s*>\s*/g, " -> "))}
      />
    </Field>
  );
}

/**
 * The parts a stage's form was built from, as tiles side by side: each part's stages in brief,
 * oldest first, ending in the form that joined. A part opens to be edited on its own.
 */
function PartsTiles({ path, shared }: { path: Path; shared: Shared }) {
  const { get, set } = useEditor();
  const problems = useContext(ProblemsContext);
  const parts: any[][] = get(path) ?? [];
  const move = (from: number, to: number) => {
    const next = [...parts];
    const [part] = next.splice(from, 1);
    next.splice(to, 0, part);
    set(path, next);
  };
  return (
    <div className="border border-stone-200 p-3 dark:border-stone-800">
      <p className="mb-2 text-xs text-muted">Built from these parts, in the order they join</p>
      <ol className="grid gap-2 sm:grid-cols-2">
        {parts.map((part, index) => {
          const stages = Array.isArray(part) ? part : [];
          const lost = Boolean(stages[stages.length - 1]?.lost);
          const nested = stages.some((stage) => Array.isArray(stage?.parts) && stage.parts.length > 0);
          return (
            <li key={index} data-path={pathKey([...path, index])} data-part-tile className="flex flex-col border border-stone-300 p-2 dark:border-stone-700">
              <div className="flex items-center gap-1">
                <span className="min-w-0 flex-1 text-sm">
                  Part {index + 1}
                  {lost && <span className="ml-1.5 text-xs text-accent">lost</span>}
                  <ProblemCount problems={problems.filter((problem) => startsWith(problem.path, [...path, index]))} />
                </span>
                <button type="button" aria-label={`Move part ${index + 1} earlier`} className={ICON_BUTTON} disabled={index === 0} onClick={() => move(index, index - 1)}>
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Move part ${index + 1} later`}
                  className={ICON_BUTTON}
                  disabled={index === parts.length - 1}
                  onClick={() => move(index, index + 1)}
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove part ${index + 1}`}
                  className={ICON_BUTTON}
                  onClick={() => {
                    if (window.confirm(`Remove part ${index + 1} and its ${stages.length} stage${stages.length === 1 ? "" : "s"}?`)) {
                      set(path, parts.filter((_, other) => other !== index));
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <ol className="my-2 flex-1 space-y-0.5 text-sm">
                {stages.map((stage, stageIndex) => (
                  <li key={stageIndex} className="flex min-w-0 items-baseline gap-1.5">
                    <span className="shrink-0 text-xs text-muted">{stageIndex === 0 ? "" : "→"}</span>
                    <span className={stageIndex === stages.length - 1 && lost ? "line-through" : ""}>
                      {stage?.form ? (
                        <FormText node={stage} size="sm" />
                      ) : (
                        <span className="text-muted">no form yet</span>
                      )}
                    </span>
                    {stage?.language && <span className="truncate text-xs text-muted">{stage.language}</span>}
                  </li>
                ))}
              </ol>
              {nested && <p className="mb-1 text-xs text-muted">Has parts of its own.</p>}
              <button
                type="button"
                data-reveal-open
                className="inline-flex items-center gap-1 self-start text-sm text-accent hover:underline"
                onClick={() => shared.openPart([...path, index])}
              >
                Edit this part <ChevronRight className="h-4 w-4" />
              </button>
            </li>
          );
        })}
      </ol>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        <button type="button" className={TEXT_BUTTON} onClick={() => set(path, [...parts, [blankPartStage()]])}>
          <Plus className="h-4 w-4" /> Add a part
        </button>
        <button
          type="button"
          className={TEXT_BUTTON}
          onClick={() => {
            if (window.confirm("Remove all the parts? The form stays, without them.")) set(path, undefined);
          }}
        >
          <Trash2 className="h-4 w-4" /> Not built from parts
        </button>
      </div>
    </div>
  );
}

/**
 * Hieroglyph details for an Egyptian stage: the Thesaurus Linguae Aegyptiae lemma, Gardiner sign
 * codes and the Manuel de Codage spelling that stacks the signs, with the result drawn as you type.
 */
function HieroglyphFields({ path, stage }: { path: Path; stage: any }) {
  const { get, set } = useEditor();
  const detail = get(path) ?? {};
  const codes: string[] = (detail.gardiner_codes ?? []).filter(Boolean);
  return (
    <fieldset data-path={pathKey(path)} className="space-y-3 border border-stone-200 p-3 dark:border-stone-800">
      <legend className="px-1 text-xs text-muted">Hieroglyph details</legend>
      <Row>
        <Text path={[...path, "tla_lemma_id"]} label="TLA lemma ID" placeholder="W400157" hint="From the Thesaurus Linguae Aegyptiae. It becomes a link." />
        <Text path={[...path, "mdc_string"]} label="Manuel de Codage" placeholder="p:t*H-R4-t:p" hint=": stacks signs, * sets them side by side, - joins groups." />
      </Row>
      <Lines path={[...path, "gardiner_codes"]} label="Gardiner codes" hint="One per line, such as Q3." />
      {(detail.mdc_string || codes.length > 0) && (
        <div className="bg-stone-100 px-2 py-1 dark:bg-stone-900" aria-label="How the hieroglyphs will look">
          <ScriptText text={stage.form ?? ""} lang="egy" script="Egyp" mdc={detail.mdc_string} gardinerCodes={codes} size="2xl" />
        </div>
      )}
      <Text path={[...path, "coptic_reflex"]} label="Coptic reflex" />
      <Row>
        <Text path={[...path, "notes"]} label="Notes (English)" />
        <Text path={[...path, "notes_bn"]} label="Notes (Bengali)" bengali />
      </Row>
      <button
        type="button"
        className={TEXT_BUTTON}
        onClick={() => {
          if (window.confirm("Remove the hieroglyph details from this stage?")) set(path, undefined);
        }}
      >
        <Trash2 className="h-4 w-4" /> Remove hieroglyph details
      </button>
    </fieldset>
  );
}

/** One stage: its language, the form in its own script, and the step leading to it. */
function StageRow({
  path,
  index,
  count,
  nested,
  shared,
  onMove,
  onRemove,
}: {
  path: Path;
  index: number;
  count: number;
  /** Inside a part, where the last stage can be lost and there are no periods. */
  nested: boolean;
  shared: Shared;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const { get, set } = useEditor();
  const stage = get(path) ?? {};
  const [more, setMore] = useState(Boolean(stage.transliteration || stage.ipa || stage.period || stage.gloss || stage.gloss_bn));
  const isLastOfPart = nested && index === count - 1;

  return (
    <div className={`relative border p-3 ${stage.lost ? "border-dashed border-stone-400 dark:border-stone-600" : "border-stone-200 dark:border-stone-800"}`}>
      <div className="mb-2 flex items-center gap-1">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center border border-accent text-xs text-accent">
          {index + 1}
        </span>
        <span className={`min-w-0 flex-1 truncate text-sm ${stage.lost ? "line-through" : ""}`} dir="auto">
          {stage.language || "New stage"}
        </span>
        <button type="button" aria-label="Move stage up" className={ICON_BUTTON} disabled={index === 0} onClick={() => onMove(index - 1)}>
          <ArrowUp className="h-4 w-4" />
        </button>
        <button type="button" aria-label="Move stage down" className={ICON_BUTTON} disabled={index === count - 1} onClick={() => onMove(index + 1)}>
          <ArrowDown className="h-4 w-4" />
        </button>
        <button type="button" aria-label="Remove stage" className={ICON_BUTTON} onClick={onRemove}>
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-3">
        <LanguageFields path={path} keys={{ language: "language", code: "lang_iso", script: "script_iso" }} />

        <Field label="Form, in its own script" hint="A starred form, such as *ḱerd-, is a reconstruction.">
          <input dir="auto" value={stage.form ?? ""} className={INPUT} onChange={(event) => set([...path, "form"], event.target.value)} />
        </Field>
        {stage.form && (
          <div className="bg-stone-100 px-2 py-1 dark:bg-stone-900" aria-label="How the form will look">
            <FormText node={stage} size="xl" />
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Check
            path={[...path, "root"]}
            label="This form is a root"
            hint="A Semitic root such as س-م-ر, or a Sanskrit root such as √gam. Drawn boxed, and shown in the simple view."
          />
          {index > 0 && (
            <Check
              path={[...path, "uncertain_link"]}
              label="The step into this stage is a guess"
              hint="Draws a broken line with a ? before this stage."
            />
          )}
          {isLastOfPart && (
            <Check path={[...path, "lost"]} label="This part was lost" hint="It didn't survive into the word: struck through, with a dashed branch." />
          )}
          {!nested && <Select path={[...path, "linked_entry"]} label="This form has its own entry" options={shared.slugs.map((slug) => [slug, slug])} />}
        </div>

        {Array.isArray(stage.parts) && <PartsTiles path={[...path, "parts"]} shared={shared} />}
        {stage.paleographic_detail && <HieroglyphFields path={[...path, "paleographic_detail"]} stage={stage} />}

        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <button type="button" className={TEXT_BUTTON} onClick={() => setMore(!more)} aria-expanded={more}>
            {more ? "− Fewer details" : nested ? "+ Transliteration, IPA, meaning" : "+ Transliteration, IPA, period, meaning"}
          </button>
          {!Array.isArray(stage.parts) && (
            <button type="button" className={TEXT_BUTTON} onClick={() => set([...path, "parts"], [[blankPartStage()], [blankPartStage()]])}>
              + Built from parts
            </button>
          )}
          {!stage.paleographic_detail && (stage.lang_iso === "egy" || stage.script_iso === "Egyp") && (
            <button
              type="button"
              className={TEXT_BUTTON}
              onClick={() => set([...path, "paleographic_detail"], { tla_lemma_id: "", gardiner_codes: [], mdc_string: "", coptic_reflex: "", notes: "" })}
            >
              + Hieroglyph details
            </button>
          )}
        </div>
        {more && (
          <div className="space-y-3">
            <Row>
              <Text path={[...path, "transliteration"]} label="Transliteration" />
              <Text path={[...path, "ipa"]} label="IPA" />
            </Row>
            <Row>
              {!nested && <Text path={[...path, "period"]} label="Period" placeholder="ca. 1500 BCE" />}
              <Text path={[...path, "gloss"]} label="Meaning (English)" />
            </Row>
            <Row>
              <Text path={[...path, "gloss_bn"]} label="Meaning (Bengali)" bengali hint="Shown in Bengali mode. Blank shows the English." />
            </Row>
          </div>
        )}
      </div>
    </div>
  );
}

function Stages({ path, nested, shared }: { path: Path; nested: boolean; shared: Shared }) {
  const { get, set } = useEditor();
  const stages: any[] = get(path) ?? [];
  // A line's stages carry their order. A part's stages don't, as in the files.
  const settle = (next: any[]) => set(path, nested ? next : renumber(next));
  const blank = (order: number) => (nested ? blankPartStage() : blankStage(order));
  const insert = (at: number) => settle([...stages.slice(0, at), blank(at + 1), ...stages.slice(at)]);
  const move = (from: number, to: number) => {
    const next = [...stages];
    const [stage] = next.splice(from, 1);
    next.splice(to, 0, stage);
    settle(next);
  };
  const remove = (at: number) => {
    if (window.confirm(`Remove stage ${at + 1}${stages[at]?.language ? `, ${stages[at].language}` : ""}?`)) {
      settle(stages.filter((_, other) => other !== at));
    }
  };

  return (
    <div>
      <p className="mb-2 text-xs text-muted">{nested ? "This part's stages, oldest first. The last is the form that joined." : "Stages, oldest first"}</p>
      <ol className="space-y-1">
        {stages.map((_, index) => (
          <li key={index}>
            <StageRow
              path={[...path, index]}
              index={index}
              count={stages.length}
              nested={nested}
              shared={shared}
              onMove={(to) => move(index, to)}
              onRemove={() => remove(index)}
            />
            <button type="button" onClick={() => insert(index + 1)} className="ml-3 inline-flex items-center gap-1 py-1 text-xs text-muted hover:text-accent">
              <Plus className="h-3.5 w-3.5" /> {index === stages.length - 1 ? "Add a stage" : "Insert a stage here"}
            </button>
          </li>
        ))}
      </ol>
      {stages.length === 0 && (
        <button type="button" onClick={() => insert(0)} className="inline-flex items-center gap-1 text-sm text-accent hover:underline">
          <Plus className="h-4 w-4" /> Add a stage
        </button>
      )}
    </div>
  );
}

/**
 * The trail from the stages down to an open part, such as "Stages › *prot(n̥)nós part 2 › *-tn̥nós part 1".
 * Each step can be tapped to go back up to it.
 */
function trail(get: (path: Path) => any, stagesPath: Path, focus: Path): Array<{ label: string; path: Path | null }> {
  const crumbs: Array<{ label: string; path: Path | null }> = [{ label: "Stages", path: null }];
  // focus is stagesPath, then stage, "parts", part for each level down.
  const rest = focus.slice(stagesPath.length);
  let at: Path = stagesPath;
  for (let step = 0; step + 2 < rest.length + 1; step += 3) {
    const stageIndex = rest[step] as number;
    const partIndex = rest[step + 2] as number;
    const stage = get([...at, stageIndex]);
    const partPath: Path = [...at, stageIndex, "parts", partIndex];
    crumbs.push({ label: `${stageName(stage, stageIndex)} part ${partIndex + 1}`, path: partPath });
    at = partPath;
  }
  return crumbs;
}

/** One part, opened on its own, with the trail back up. */
function PartView({ stagesPath, focus, shared, onGo }: { stagesPath: Path; focus: Path; shared: Shared; onGo: (path: Path | null) => void }) {
  const { get } = useEditor();
  const crumbs = trail(get, stagesPath, focus);
  const parent = crumbs[crumbs.length - 2];
  return (
    <div className="space-y-3">
      <nav aria-label="Where this part sits" className="flex flex-wrap items-center gap-x-1 gap-y-1 text-sm">
        {crumbs.map((crumb, index) => (
          <span key={index} className="inline-flex items-center gap-1">
            {index > 0 && <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 text-muted" />}
            {index === crumbs.length - 1 ? (
              <span aria-current="location">{crumb.label}</span>
            ) : (
              <button type="button" className="text-accent hover:underline" onClick={() => onGo(crumb.path)}>
                {crumb.label}
              </button>
            )}
          </span>
        ))}
      </nav>
      {get(focus) === undefined ? (
        <p className="text-sm text-muted">This part has been removed.</p>
      ) : (
        <Stages path={focus} nested shared={shared} />
      )}
      <button type="button" className={TEXT_BUTTON} onClick={() => onGo(parent?.path ?? null)}>
        <ArrowLeft className="h-4 w-4" /> Back to {parent?.label ?? "the stages"}
      </button>
    </div>
  );
}

/**
 * A list of stages, oldest first, where a part opens in place of the stages to be edited on its
 * own. Etymology lines use it, and so do sound-alikes and false etymologies.
 */
export function StageEditor({ path, slugs }: { path: Path; slugs: string[] }) {
  const [focus, setFocus] = useState<Path | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  // Opening or leaving a part keeps your place: the stages come back into view at the top.
  const go = (next: Path | null) => {
    setFocus(next);
    setTimeout(() => ref.current?.scrollIntoView({ block: "start" }), 0);
  };
  const shared: Shared = { slugs, openPart: go };
  return (
    <div ref={ref} className="scroll-mt-32">
      {focus ? <PartView stagesPath={path} focus={focus} shared={shared} onGo={go} /> : <Stages path={path} nested={false} shared={shared} />}
    </div>
  );
}

/** A first stage, for a word that has none yet. */
export const firstStage = () => [blankStage(1)];

/** The line drawn as the entry page draws it, from the editor's unsaved state. */
function LinePreview({ line }: { line: any }) {
  const json = JSON.stringify(line);
  const prepared = useMemo(() => {
    try {
      const stored = pruneBlanks(JSON.parse(json));
      return {
        ...stored,
        classification_label: stored.classification_label ?? { en: "", bn: "" },
        caveat: stored.caveat ?? { en: "", bn: "" },
        linguistic_phylum: stored.linguistic_phylum ?? "",
        transmission_path: stored.transmission_path ?? [],
        confidence: deriveConfidence(stored.confidence ?? { criteria: {}, consensus_level: "" }),
      } as EtymologicalTrajectory;
    } catch {
      return null;
    }
  }, [json]);
  if (!prepared) return null;
  return (
    <div className="border border-dashed border-stone-300 p-3 dark:border-stone-700">
      <p className="mb-2 text-xs text-muted">How it will look</p>
      <PreviewBoundary resetKey={json}>
        <ol>
          <Trajectory trajectory={prepared} index={0} numbered={false} expanded />
        </ol>
      </PreviewBoundary>
    </div>
  );
}

function LineCard({
  index,
  count,
  primaryId,
  isCompound,
  slugs,
  onMove,
  onDuplicate,
  onRemove,
  onMakePrimary,
}: {
  index: number;
  count: number;
  primaryId: string;
  isCompound: boolean;
  slugs: string[];
  onMove: (to: number) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onMakePrimary: () => void;
}) {
  const { get } = useEditor();
  const path: Path = ["etymological_trajectories", index];
  const line = get(path) ?? {};
  const [asJson, setAsJson] = useState(false);
  const lineProblems = useProblems(path, true);
  const confidence = line.confidence ?? { criteria: {}, consensus_level: "" };
  const scored = hasEvidence(confidence) ? deriveConfidence(confidence) : null;
  const isPrimary = Boolean(line.id) && line.id === primaryId;
  const title = line.classification_label?.en || line.classification_label?.bn || line.id || `Line ${index + 1}`;


  return (
    <details data-path={pathKey(path)} open={index === 0 || count === 1} className="border border-stone-300 dark:border-stone-700">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2">
        <span className="min-w-0 flex-1">
          <span className="block truncate" dir="auto">
            {title}
            <ProblemCount problems={lineProblems} />
          </span>
          <span className="block text-xs text-muted">
            {[STATUS_LABELS[line.status as keyof typeof STATUS_LABELS]?.en, scored && `${scored.score}%`, isPrimary && "main line"]
              .filter(Boolean)
              .join(" · ") || "No status yet"}
          </span>
        </span>
        <span className="flex items-center" onClick={(event) => event.preventDefault()}>
          {!isCompound && (
            <button
              type="button"
              aria-label={isPrimary ? "The main line" : "Make this the main line"}
              title={isPrimary ? "The main line" : "Make this the main line"}
              className={`${ICON_BUTTON} ${isPrimary ? "text-accent" : ""}`}
              onClick={onMakePrimary}
            >
              <Star className="h-4 w-4" fill={isPrimary ? "currentColor" : "none"} />
            </button>
          )}
          <button type="button" aria-label="Edit this line as JSON" title="Edit as JSON" className={`${ICON_BUTTON} ${asJson ? "text-accent" : ""}`} onClick={() => setAsJson(!asJson)}>
            <Braces className="h-4 w-4" />
          </button>
          <button type="button" aria-label="Duplicate line" title="Duplicate" className={ICON_BUTTON} onClick={onDuplicate}>
            <Copy className="h-4 w-4" />
          </button>
          <button type="button" aria-label="Move line up" className={ICON_BUTTON} disabled={index === 0} onClick={() => onMove(index - 1)}>
            <ArrowUp className="h-4 w-4" />
          </button>
          <button type="button" aria-label="Move line down" className={ICON_BUTTON} disabled={index === count - 1} onClick={() => onMove(index + 1)}>
            <ArrowDown className="h-4 w-4" />
          </button>
          <button type="button" aria-label="Remove line" className={ICON_BUTTON} onClick={onRemove}>
            <Trash2 className="h-4 w-4" />
          </button>
        </span>
      </summary>

      <div className="space-y-4 border-t border-stone-200 p-3 dark:border-stone-800">
        {asJson ? (
          <JsonBox path={path} label="This line as JSON" rows={24} />
        ) : (
          <>
            <Row>
              <Text path={[...path, "id"]} label="ID" hint="Any short name, unique in this entry." />
              <Select path={[...path, "status"]} label="Status" options={STATUSES} />
            </Row>
            <Row>
              <Text path={[...path, "classification_label", "en"]} label="Label (English)" />
              <Text path={[...path, "classification_label", "bn"]} label="Label (Bengali)" bengali />
            </Row>
            <FamilySteps path={[...path, "linguistic_phylum"]} />
            <Row>
              <Text path={[...path, "root_family"]} label="Root family" placeholder="PIE *ḱerd-" />
              <Text path={[...path, "reconstructed_root"]} label="Reconstructed root" placeholder="*ḱr̥d-yóm" />
            </Row>
            <Row>
              <Text path={[...path, "root_family_gloss", "en"]} label="Root family meaning (English)" />
              <Text path={[...path, "root_family_gloss", "bn"]} label="Root family meaning (Bengali)" bengali />
            </Row>
            <Row>
              <Text path={[...path, "reconstructed_root_gloss", "en"]} label="Root meaning (English)" />
              <Text path={[...path, "reconstructed_root_gloss", "bn"]} label="Root meaning (Bengali)" bengali />
            </Row>
            <Row>
              <Text path={[...path, "immediate_source"]} label="Immediate source" />
              <Text path={[...path, "cultural_prominence"]} label="Cultural prominence" />
            </Row>

            <fieldset className="border border-stone-200 p-3 dark:border-stone-800">
              <legend className="px-1 text-xs text-muted">Confidence: points in brackets</legend>
              <div className="space-y-3">
                <Row>
                  <Select path={[...path, "confidence", "criteria", "phonological_regularity"]} label="Sound change" options={weighted(PHONOLOGY_WEIGHTS)} />
                  <Select path={[...path, "confidence", "criteria", "attestation_status"]} label="Attestation" options={weighted(ATTESTATION_WEIGHTS)} />
                </Row>
                <Row>
                  <Select path={[...path, "confidence", "criteria", "morphological_integrity"]} label="Word formation" options={weighted(MORPHOLOGY_WEIGHTS)} />
                  <Select path={[...path, "confidence", "consensus_level"]} label="Scholarly consensus" options={weighted(CONSENSUS_WEIGHTS)} />
                </Row>
                <Check
                  path={[...path, "confidence", "criteria", "onomastic_precedent"]}
                  label={`Attested as a name before (${ONOMASTIC_PRECEDENT_POINTS})`}
                />
                {scored ? <ConfidenceMeter confidence={scored} showDescription /> : <p className="text-xs text-muted">No score until some evidence is chosen.</p>}
              </div>
            </fieldset>

            <StageEditor path={[...path, "transmission_path"]} slugs={slugs} />

            <Row>
              <Text path={[...path, "caveat", "en"]} label="Caveat (English)" multiline />
              <Text path={[...path, "caveat", "bn"]} label="Caveat (Bengali)" multiline bengali />
            </Row>
          </>
        )}
        <LinePreview line={line} />
      </div>
    </details>
  );
}

/**
 * The etymology lines as cards. Each line can still be edited as JSON from its own button, and the
 * whole entry from the JSON tab.
 */
export default function EtymologyEditor({ slug, slugs }: { slug: string; slugs: string[] }) {
  const { get, set } = useEditor();
  const lines: any[] = get(["etymological_trajectories"]) ?? [];
  const primaryId: string = get(["editorial_verdict", "primary_trajectory_id"]) ?? "";
  const isCompound = get(["convergence_type"]) === "compound";
  const compoundUnset = isCompound && (lines.length < 2 || lines.some((line) => line?.status !== "compound_element"));
  const primaryProblems = useProblems(["editorial_verdict", "primary_trajectory_id"]);

  /** IDs no other line has, like TRAJ-TANSU-3. */
  const freshIds = (count: number, existing = lines) => {
    const taken = new Set(existing.map((line) => line?.id));
    const ids: string[] = [];
    for (let number = existing.length + 1; ids.length < count; number += 1) {
      const id = `TRAJ-${slug.toUpperCase()}-${number}`;
      if (!taken.has(id)) ids.push(id);
    }
    return ids;
  };
  const freshId = () => freshIds(1)[0];
  const setLines = (next: any[]) => set(["etymological_trajectories"], next);
  const move = (from: number, to: number) => {
    const next = [...lines];
    const [line] = next.splice(from, 1);
    next.splice(to, 0, line);
    setLines(next);
  };

  /** A compound has one line per part, each with the status compound_element, and no main line. */
  const setUpCompound = () => {
    const marked = lines.map((line) => ({ ...line, status: "compound_element" }));
    const added = freshIds(Math.max(0, 2 - marked.length), marked).map((id) => blankLine(id, "compound_element"));
    setLines([...marked, ...added]);
    set(["editorial_verdict", "primary_trajectory_id"], "");
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted">
        {isCompound
          ? "Etymology lines: one per part of the compound, in the order the parts come."
          : "Etymology lines: one per line of descent. The star marks the main line."}
      </p>
      <ProblemNotes problems={primaryProblems} />
      {compoundUnset && (
        <div className="border border-accent p-3 text-sm">
          <p>
            A compound needs a line for each of its parts, at least two, each with the status &ldquo;part of the compound&rdquo;, and
            no main line.
          </p>
          <button type="button" className="mt-2 bg-accent px-3 py-1 text-sm text-[var(--color-ground)]" onClick={setUpCompound}>
            {lines.length < 2 ? "Set up the parts" : "Mark every line as a part"}
          </button>
        </div>
      )}
      {lines.map((_, index) => (
        <LineCard
          key={index}
          index={index}
          count={lines.length}
          primaryId={primaryId}
          isCompound={isCompound}
          slugs={slugs}
          onMove={(to) => move(index, to)}
          onDuplicate={() => setLines([...lines.slice(0, index + 1), { ...structuredClone(lines[index]), id: freshId() }, ...lines.slice(index + 1)])}
          onRemove={() => {
            const line = lines[index];
            if (!window.confirm(`Remove the line “${line?.classification_label?.en || line?.id || index + 1}”?`)) return;
            setLines(lines.filter((_, other) => other !== index));
            if (line?.id && line.id === primaryId) set(["editorial_verdict", "primary_trajectory_id"], "");
          }}
          onMakePrimary={() => {
            let id = lines[index]?.id;
            if (!id) {
              id = freshId();
              set(["etymological_trajectories", index, "id"], id);
            }
            set(["editorial_verdict", "primary_trajectory_id"], id === primaryId ? "" : id);
          }}
        />
      ))}
      <button
        type="button"
        className="inline-flex items-center gap-1 text-sm text-accent hover:underline"
        onClick={() => setLines([...lines, blankLine(freshId(), isCompound ? "compound_element" : "")])}
      >
        <Plus className="h-4 w-4" /> {isCompound ? "Add a part" : "Add an etymology line"}
      </button>
    </div>
  );
}
