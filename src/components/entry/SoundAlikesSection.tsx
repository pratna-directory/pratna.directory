import { Fragment } from "react";
import type { SoundAlike } from "@/types/pratnakosha";
import T from "@/components/i18n/T";
import ScriptText from "@/components/typography/ScriptText";
import { LABELS } from "@/lib/i18n/labels";
import { bnTerm } from "@/lib/i18n/terms";
import { historyStages } from "@/lib/data/stages";
import { Stages } from "./EtymologicalTrajectoryTree";
import { Bilingual, Section } from "./Section";
import StageChain from "./StageChain";

/** Says plainly what these words are, so a reader never takes one for the name's origin. */
export function SoundAlikesIntro() {
  return (
    <Bilingual
      bn="এই শব্দগুলো নামটির মতো শোনায়, তবে উৎসের দিক থেকে নামটির সঙ্গে সম্পর্কিত নয়। তবু কেউ চাইলে এর কোনো একটি অর্থ মনে রেখে নামটি বেছে নিতে পারেন।"
      en="These words sound like the name but aren't related to it by origin. A family may still choose the name with one of these meanings in mind."
    />
  );
}

/**
 * Where the sound-alike word itself came from, apart from the name: the full tree in the detailed
 * view, and in the simple view the attested forms in a row, if there are at least two.
 */
function WordHistory({ item, full }: { item: SoundAlike; full: boolean }) {
  const path = item.transmission_path ?? [];
  const readable = historyStages(path);
  if (full ? path.length === 0 : readable.length < 2) return null;
  return (
    <div className="mt-2">
      <p className="mb-1 text-xs text-muted">
        <T {...LABELS.trees.word_history} />
      </p>
      {full ? (
        <div className="ml-2.5">
          <Stages nodes={path} />
        </div>
      ) : (
        <StageChain stages={readable} />
      )}
    </div>
  );
}

export function SoundAlikeList({ items, showNotes = false }: { items: SoundAlike[]; showNotes?: boolean }) {
  return (
    <ul className={`mt-3 ${showNotes ? "space-y-5" : "space-y-3"}`}>
      {items.map((item, index) => (
        <li key={index}>
          <div className="flex flex-wrap items-baseline gap-x-2">
            {item.forms.map((form, formIndex) => (
              <Fragment key={formIndex}>
                {formIndex > 0 && <span className="text-muted">/</span>}
                <ScriptText text={form.text} lang={item.lang} script={item.script} size="lg" />
                {form.transliteration && <span className="italic">{form.transliteration}</span>}
              </Fragment>
            ))}
            {(item.gloss?.bn || item.gloss?.en) && (
              <span className="text-sm">
                ‘<T bn={item.gloss.bn || item.gloss.en} en={item.gloss.en || item.gloss.bn} />’
              </span>
            )}
            {item.language && (
              <span className="text-xs text-muted">
                <T bn={bnTerm(item.language)} en={item.language} />
              </span>
            )}
            {item.match === "near" && (
              <span className="text-xs text-muted">
                <T bn="কাছাকাছি উচ্চারণ" en="close match" />
              </span>
            )}
          </div>
          {showNotes && item.note && (
            <div className="mt-0.5 text-stone-600 dark:text-stone-400">
              <Bilingual bn={item.note.bn} en={item.note.en} className="text-xs" />
            </div>
          )}
          <WordHistory item={item} full={showNotes} />
        </li>
      ))}
    </ul>
  );
}

export default function SoundAlikesSection({ items }: { items?: SoundAlike[] }) {
  if (!items?.length) return null;

  return (
    <Section id="sound-alikes" {...LABELS.sections.sound_alikes}>
      <SoundAlikesIntro />
      <SoundAlikeList items={items} showNotes />
    </Section>
  );
}
