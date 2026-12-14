import { Fragment } from "react";
import Link from "next/link";
import type {
  BilingualString,
  ConvergenceType,
  EditorialVerdict,
  EtymologicalTrajectory,
  PhilologicalConfidence,
  TrajectoryStatus,
  TransmissionNode,
} from "@/types/pratnakosha";
import T from "@/components/i18n/T";
import ScriptText from "@/components/typography/ScriptText";
import { EntryLink, richText } from "@/components/typography/RichText";
import { formatBidiChain, tlaLemmaUrl } from "@/lib/linguistics/paleography";
import {
  ATTESTATION_WEIGHTS,
  CONSENSUS_WEIGHTS,
  hasEvidence,
  MORPHOLOGY_WEIGHTS,
  PHONOLOGY_WEIGHTS,
  tierDefinition,
} from "@/lib/linguistics/confidence";
import { toBnDigits } from "@/lib/format";
import { LABELS } from "@/lib/i18n/labels";
import { ConfidenceMeter } from "./Meters";
import FormText from "./FormText";
import PartsFormula from "./PartsFormula";
import UncertainMark from "./UncertainMark";
import { bnPeriod, bnTerm } from "@/lib/i18n/terms";
import { Bilingual, Dotted, Section } from "./Section";

const CONVERGENCE_LABELS: Record<ConvergenceType, { bn: string; en: string }> = {
  polygenetic_homophone: { bn: "বহুউৎসজাত সমোচ্চারণ", en: "Polygenetic convergence" },
  monogenetic: { bn: "একক উৎসজাত", en: "Single line of descent" },
  accidental_convergence: { bn: "আকস্মিক ধ্বনিগত সমাপতন", en: "Accidental homophony" },
  compound: { bn: "সমাসবদ্ধ শব্দ", en: "Compound" },
  competing_explanations: { bn: "একাধিক ব্যাখ্যা", en: "Competing explanations" },
};

export const STATUS_LABELS: Record<TrajectoryStatus, { bn: string; en: string }> = {
  primary_valid: { bn: "প্রধান", en: "primary" },
  valid_independent: { bn: "স্বতন্ত্র উৎস", en: "independent source" },
  valid_independent_remote: { bn: "দূরবর্তী উৎস", en: "remote source" },
  folk_conflation: { bn: "লোক-সংমিশ্রণ", en: "folk conflation" },
  spurious_grammatical_borrowing: { bn: "ভ্রান্ত ঋণ", en: "spurious borrowing" },
  compound_element: { bn: "সমাসের অংশ", en: "part of the compound" },
  traditional_analysis: { bn: "প্রথাগত ব্যাখ্যা", en: "traditional explanation" },
  variant_route: { bn: "অন্য বানানের পথ", en: "route of other spellings" },
};

const BN_LETTERS = ["ক", "খ", "গ", "ঘ", "ঙ", "চ"];

function TlaLink({ lemmaId }: { lemmaId: string }) {
  const url = tlaLemmaUrl(lemmaId);
  if (!url) return <span>TLA {lemmaId}</span>;
  return (
    <a href={url} rel="noopener" className="underline decoration-1 underline-offset-2 hover:text-accent">
      TLA {lemmaId}
    </a>
  );
}

/** One line of a descent path. ScriptText isolates each step, so the order always reads left to right. */
function DescentChain({ nodes }: { nodes: TransmissionNode[] }) {
  return (
    <p
      dir="ltr"
      role="group"
      aria-label={formatBidiChain(nodes.map((node) => node.form))}
      className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 text-muted"
    >
      {nodes[0]?.parts && (
        <>
          <PartsFormula parts={nodes[0].parts} size="sm" />
          <span aria-hidden="true">→</span>
        </>
      )}
      {nodes.map((node, index) => (
        <Fragment key={index}>
          {index > 0 &&
            (node.uncertain_link ? (
              <UncertainMark className="mx-0.5 self-center" />
            ) : (
              <span aria-hidden="true">→</span>
            ))}
          <FormText node={node} size="sm" />
        </Fragment>
      ))}
    </p>
  );
}

/** The score, and the evidence it was computed from. */
function ConfidenceEvidence({ confidence }: { confidence: PhilologicalConfidence }) {
  const { criteria, consensus_level: consensus } = confidence;
  const rows = [
    { bn: "ধ্বনি", en: "Phonology", value: PHONOLOGY_WEIGHTS[criteria.phonological_regularity] },
    { bn: "প্রমাণ", en: "Attestation", value: ATTESTATION_WEIGHTS[criteria.attestation_status] },
    { bn: "গঠন", en: "Morphology", value: MORPHOLOGY_WEIGHTS[criteria.morphological_integrity] },
    {
      bn: "নাম হিসেবে",
      en: "As a name",
      value: criteria.onomastic_precedent
        ? { bn: "পূর্বদৃষ্টান্ত আছে", en: "Has precedent" }
        : { bn: "পূর্বদৃষ্টান্ত নেই", en: "No precedent" },
    },
    { bn: "পণ্ডিতমত", en: "Consensus", value: CONSENSUS_WEIGHTS[consensus] },
  ].filter((row) => row.value);
  return (
    <div className="mt-3 max-w-md">
      <ConfidenceMeter confidence={confidence} />
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 text-xs">
        {rows.map((row) => (
          <Fragment key={row.en}>
            <dt className="text-muted">
              <T bn={row.bn} en={row.en} />
            </dt>
            <dd>
              <T bn={row.value.bn} en={row.value.en} />
            </dd>
          </Fragment>
        ))}
      </dl>
      <Link
        href="/methodology#confidence"
        className="mt-1 inline-flex h-6 items-center text-xs text-muted underline decoration-1 underline-offset-2 hover:text-accent"
      >
        <T bn="মাপকাঠি" en="How this is scored" />
      </Link>
    </div>
  );
}

/** Shows English in Bengali mode until a Bengali gloss exists. */
function RootGloss({ gloss }: { gloss?: Partial<BilingualString> }) {
  if (!gloss?.en && !gloss?.bn) return null;
  return (
    <>
      {" ‘"}
      <T bn={gloss.bn || gloss.en} en={gloss.en || gloss.bn} />
      {"’"}
    </>
  );
}

const TREE_LINE = "border-stone-300 dark:border-stone-700";
// Drawn by hand because a dashed border's dashes are too short to read as a break at 1px.
const BROKEN_LINE =
  "w-px text-stone-300 bg-[repeating-linear-gradient(to_bottom,currentColor_0,currentColor_6px,transparent_6px,transparent_11px)] dark:text-stone-700";

/** A line of descent drawn as a tree, oldest stage first. Sound-alikes and false etymologies use it too. */
export function Stages({ nodes }: { nodes: TransmissionNode[] }) {
  return (
    <ol>
      {nodes.map((node, index) => (
        <Stage key={index} node={node} next={nodes[index + 1]} />
      ))}
    </ol>
  );
}

/**
 * What a form was built from, drawn above it. Each part hangs off a line that runs down into the
 * form, with a + on the line between parts. A part that was lost has a dashed branch.
 */
function Parts({ parts }: { parts: TransmissionNode[][] }) {
  return (
    <ul>
      {parts.map((path, index) => (
        <li key={index} className="relative pb-3 pl-5">
          <span
            aria-hidden="true"
            className={`absolute left-0 top-2.5 w-5 border-t ${path[path.length - 1]?.lost ? "border-dashed" : ""} ${TREE_LINE}`}
          />
          <span aria-hidden="true" className={`absolute -bottom-2.5 left-0 top-2.5 border-l ${TREE_LINE}`}>
            {index < parts.length - 1 && (
              <span className="absolute bottom-3 left-0 flex h-4 w-4 -translate-x-1/2 items-center justify-center rounded-full border border-accent bg-ground text-xs leading-none text-accent">
                +
              </span>
            )}
          </span>
          <Stages nodes={path} />
        </li>
      ))}
    </ul>
  );
}

/** Each stage draws its own branch and the line down to the next, so the tree ends at its first and last stages. */
function Stage({ node, next }: { node: TransmissionNode; next?: TransmissionNode }) {
  const paleo = node.paleographic_detail;
  const form = <FormText node={node} size="lg" mdc={paleo?.mdc_string} className={node.lost ? "text-muted line-through decoration-1" : ""} />;
  return (
    <li>
      {node.parts && <Parts parts={node.parts} />}
      <div className={`relative pl-5 ${next ? "pb-3" : ""}`}>
        <span aria-hidden="true" className={`absolute left-0 top-2.5 w-3 border-t ${TREE_LINE}`} />
        {next && (
          <span
            className={`absolute -bottom-2.5 left-0 top-2.5 ${
              next.uncertain_link ? BROKEN_LINE : `border-l ${TREE_LINE}`
            }`}
          >
            {next.uncertain_link && (
              <UncertainMark className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2" />
            )}
          </span>
        )}
        <div className="text-xs text-muted">
          <Dotted
            items={[
              node.language && <T bn={bnTerm(node.language)} en={node.language} />,
              node.period && (
                <span className="italic">
                  <T bn={bnPeriod(node.period)} en={node.period} />
                </span>
              ),
              node.root && <T {...LABELS.trees.root} />,
            ]}
          />
        </div>
        {/* A boxed root stands taller than a word, so it gets room above and below, even between its label and gloss. */}
        <div className={`flex flex-wrap items-baseline gap-x-2 ${node.root ? "mb-1.5 mt-1" : ""}`}>
          {node.linked_entry ? <EntryLink slug={node.linked_entry}>{form}</EntryLink> : form}
          {node.transliteration && <span className="italic">{node.transliteration}</span>}
          {node.ipa && <span className="font-ipa text-xs text-muted">{node.ipa}</span>}
          {node.lost && (
            <span className="text-xs text-muted">
              <T bn="লোপ পেয়েছে" en="dropped out" />
            </span>
          )}
        </div>
        {node.gloss && (
          <p className="text-sm text-stone-600 dark:text-stone-400">
            &lsquo;<T bn={richText(node.gloss_bn || node.gloss)} en={richText(node.gloss)} />&rsquo;
          </p>
        )}
        {paleo && (
          <div className="mt-1 space-y-0.5 text-xs text-muted">
            {(paleo.tla_lemma_id || paleo.gardiner_codes?.length) && (
              <p className="flex flex-wrap gap-x-3 font-mono">
                {paleo.tla_lemma_id && <TlaLink lemmaId={paleo.tla_lemma_id} />}
                {paleo.gardiner_codes?.length ? <span>Gardiner {paleo.gardiner_codes.join(" ")}</span> : null}
              </p>
            )}
            {paleo.coptic_reflex && (
              <p>
                <T bn="কপ্টিক" en="Coptic" />:{" "}
                <ScriptText text={paleo.coptic_reflex} lang="cop" script="Copt" size="sm" />
              </p>
            )}
            {paleo.notes && (
              <p>
                <T bn={richText(paleo.notes_bn || paleo.notes)} en={richText(paleo.notes)} />
              </p>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

export function Trajectory({
  trajectory,
  index,
  numbered,
  expanded,
}: {
  trajectory: EtymologicalTrajectory;
  index: number;
  numbered: boolean;
  expanded: boolean;
}) {
  const status = STATUS_LABELS[trajectory.status];
  const { classification_label: label } = trajectory;
  const { confidence } = trajectory;
  const tier = tierDefinition(confidence.tier);
  const phylum = trajectory.linguistic_phylum
    .split("->")
    .map((part) => part.trim())
    .filter(Boolean);

  const heading = (
    <>
      <h3 className="inline font-normal">
        {numbered && (
          <span className="mr-1.5 text-muted">
            <T bn={`${BN_LETTERS[index] ?? index + 1}.`} en={`${String.fromCharCode(97 + index)}.`} />
          </span>
        )}
        <span lang="bn" className="lang-bn font-bengali text-lg">
          {label.bn}
        </span>
        <span className="lang-en">{label.en}</span>
      </h3>
      <p className="text-xs text-muted">
        <Dotted
          items={[
            status && <T bn={status.bn} en={status.en} />,
            hasEvidence(confidence) && (
              <T
                key="confidence"
                bn={`${tier.bn} ${toBnDigits(confidence.score)}%`}
                en={`${tier.en} ${confidence.score}%`}
              />
            ),
            phylum.length > 0 && <T bn={phylum.map(bnTerm).join(" › ")} en={phylum.join(" › ")} />,
          ]}
        />
      </p>
    </>
  );

  const body = (
    <>
      {(trajectory.reconstructed_root || trajectory.root_family) && (
        <p className="mt-1 text-sm">
          <Dotted
            items={[
              trajectory.reconstructed_root && (
                <span>
                  {trajectory.reconstructed_root}
                  <RootGloss gloss={trajectory.reconstructed_root_gloss} />
                </span>
              ),
              trajectory.root_family && (
                <span className="text-muted">
                  {trajectory.root_family}
                  <RootGloss gloss={trajectory.root_family_gloss} />
                </span>
              ),
            ]}
          />
        </p>
      )}

      {trajectory.transmission_path.length > 0 && (
        <div className="ml-2.5 mt-3">
          <Stages nodes={trajectory.transmission_path} />
        </div>
      )}

      {trajectory.caveat && (trajectory.caveat.bn || trajectory.caveat.en) && (
        <div className="mt-3 text-stone-600 dark:text-stone-400">
          <Bilingual bn={trajectory.caveat.bn} en={trajectory.caveat.en} className="text-xs" />
        </div>
      )}

      {hasEvidence(confidence) && <ConfidenceEvidence confidence={confidence} />}
    </>
  );

  if (expanded) {
    return (
      <li className="min-w-0">
        {heading}
        {body}
      </li>
    );
  }

  return (
    <li>
      <details>
        <summary className="cursor-pointer">
          {heading}
          <DescentChain nodes={trajectory.transmission_path} />
        </summary>
        {body}
      </details>
    </li>
  );
}

export default function EtymologicalTrajectoryTree({
  trajectories,
  convergenceType,
  verdict,
}: {
  trajectories: EtymologicalTrajectory[];
  convergenceType: ConvergenceType;
  verdict: EditorialVerdict;
}) {
  if (trajectories.length === 0 && !verdict.summary.bn && !verdict.summary.en) return null;

  const convergence = CONVERGENCE_LABELS[convergenceType];
  const isCompound = convergenceType === "compound";
  // Two parts fit side by side on a wide screen. More than that, or a narrow screen, stacks them in order.
  const layout = isCompound && trajectories.length === 2 ? "grid gap-8 md:grid-cols-2" : "space-y-8";
  // Primary line first, whatever order the data lists them in.
  const ordered = [...trajectories].sort(
    (a, b) =>
      Number(b.id === verdict.primary_trajectory_id) -
      Number(a.id === verdict.primary_trajectory_id)
  );

  return (
    <Section id="etymology" {...LABELS.sections.etymology}>
      {convergence && (
        <p className="mb-1 text-xs text-muted">
          <T bn={convergence.bn} en={convergence.en} />
        </p>
      )}
      <Bilingual bn={verdict.summary.bn} en={verdict.summary.en} />

      <ol className={`mt-6 ${layout}`}>
        {ordered.map((trajectory, index) => (
          <Trajectory
            key={index}
            trajectory={trajectory}
            index={index}
            numbered={ordered.length > 1}
            expanded={isCompound || index === 0}
          />
        ))}
      </ol>
    </Section>
  );
}
