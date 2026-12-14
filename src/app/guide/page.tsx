import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import AttestationsSection from "@/components/entry/AttestationsSection";
import CollapsibleTables from "@/components/entry/CollapsibleTables";
import DefinitionsApparatus from "@/components/entry/DefinitionsApparatus";
import EtymologicalTrajectoryTree from "@/components/entry/EtymologicalTrajectoryTree";
import HeadwordHeader, { HeadwordTitle } from "@/components/entry/HeadwordHeader";
import PseudoEtymologySection from "@/components/entry/PseudoEtymologySection";
import { Bilingual, Section } from "@/components/entry/Section";
import SoundAlikesSection from "@/components/entry/SoundAlikesSection";
import T from "@/components/i18n/T";
import PageShell from "@/components/layout/PageShell";
import { LABELS } from "@/lib/i18n/labels";
import { getAllEntries, getTranslationSatellite, getTransliterationSatellite } from "@/lib/data/loader";
import type { PratnakoshaEntry } from "@/types/pratnakosha";
import { entryForms } from "@/lib/unicode/entryForms";
import { UL, type Label } from "@/lib/unicode/labels";

export const metadata: Metadata = { title: "ভুক্তি পড়ার নির্দেশিকা — প্রত্নকোষ" };

interface Term {
  bn: string;
  en: string;
  textBn: string;
  textEn: string;
}

/** Guide terms from Unicode labels that have a description, in the order given. */
function termsOf(labels: Record<string, Label> | Label[]): Term[] {
  return Object.values(labels)
    .filter((label): label is Label & { about: NonNullable<Label["about"]> } => Boolean(label.about))
    .map((label) => ({ bn: label.bn, en: label.en, textBn: label.about.bn, textEn: label.about.en }));
}

const guideHeading = (label: Label) => ({ bn: label.bn, en: label.en });

const UNICODE_MAP_TERMS = termsOf([
  UL.map.plane,
  UL.map.block,
  UL.properties.code_point,
  UL.properties.name,
  UL.properties.decimal,
  UL.map.added_in,
  ...Object.values(UL.properties as Record<string, Label>).filter(
    (label) => ![UL.properties.code_point, UL.properties.name, UL.properties.decimal].includes(label as never)
  ),
  UL.status.noncharacter,
  UL.status.private_use,
  UL.status.surrogate,
  UL.cards.notes,
  UL.cards.confusables,
  UL.cards.emoji,
  UL.cards.encodings,
  UL.fonts.label,
]);

const UNICODE_CUNEIFORM_TERMS = termsOf([UL.cuneify.language, UL.cuneify.method, UL.cuneify.hand, UL.cuneify.sign_names, UL.cuneify.determinative, UL.cuneify.unknown, UL.cuneify.unencoded, UL.cards.cuneiform]);

const UNICODE_HAN_TERMS = termsOf([
  UL.learner.title,
  UL.learner.radical,
  UL.study.remaining,
  UL.learner.japanese_readings,
  UL.learner.structure,
  UL.learner.words,
  UL.learner.stroke_order,
  UL.lists.kangxi,
  UL.lists.hsk,
  UL.lists.tocfl,
  UL.lists.joyo,
  UL.lists.jlpt,
  UL.lists.zipf,
  UL.study.view_grid,
  UL.study.view_cards,
  UL.study.view_words,
  UL.study.anki,
]);

/** The entry the guide is built around, chosen for showing the most parts from one real word. */
const GUIDE_ENTRY = "pratna";

/** The sample is real page content, shown in a frame with its own top margin removed. */
function Sample({ from, children }: { from: PratnakoshaEntry; children: ReactNode }) {
  return (
    <figure className="mt-3 border border-stone-200 dark:border-stone-800">
      <div className="overflow-hidden p-4 [&>*:first-child]:mt-0">{children}</div>
      <figcaption className="border-t border-stone-200 px-4 py-1.5 text-xs text-muted dark:border-stone-800">
        <T bn="নমুনা: " en="Sample from " />
        <Link href={`/entry/${from.slug}`} className="underline decoration-1 underline-offset-2 hover:text-accent">
          <T bn={from.headword.target_script.text} en={from.headword.latin_script} />
        </Link>
      </figcaption>
    </figure>
  );
}

function Part({
  id,
  bn,
  en,
  introBn,
  introEn,
  terms,
  children,
}: {
  id: string;
  bn: string;
  en: string;
  introBn: string;
  introEn: string;
  terms?: Term[];
  children?: ReactNode;
}) {
  return (
    <Section id={id} bn={bn} en={en}>
      <Bilingual bn={introBn} en={introEn} />
      {terms && (
        <dl className="mt-3 grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[9rem_1fr]">
          {terms.map((term, index) => (
            <div key={`${term.en}-${index}`} className="contents">
              <dt className="text-muted">
                <T bn={term.bn} en={term.en} />
              </dt>
              <dd className="mb-1.5 sm:mb-0">
                <T bn={term.textBn} en={term.textEn} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {children}
    </Section>
  );
}

export default function GuidePage() {
  const entries = getAllEntries();
  const example = entries.find((entry) => entry.slug === GUIDE_ENTRY) ?? entries[0];
  if (!example) return <PageShell bn="ভুক্তি পড়ার নির্দেশিকা" en="Guide to entries">{null}</PageShell>;

  // Stay on the one example wherever it has the part, and borrow from another entry only if it doesn't.
  const candidates = [example, ...entries];
  const withFalseEtymology = candidates.find((entry) => entry.pseudo_etymology?.branches?.length);
  const withSoundAlikes = candidates.find((entry) => entry.sound_alikes?.length);
  const withAttestation = candidates.find((entry) => entry.attestations.length);

  return (
    <PageShell bn="ভুক্তি পড়ার নির্দেশিকা" en="Guide to entries">
      <Bilingual
        bn="প্রতিটি ভুক্তির গঠন একই। নিচে একটি সত্যিকারের ভুক্তির প্রতিটি অংশ দেখানো ও ব্যাখ্যা করা হয়েছে। নমুনাগুলো সরাসরি ভুক্তি থেকে নেওয়া, তাই ভুক্তি বদলালে এগুলোও বদলায়।"
        en="Every entry has the same structure. Each part of a real entry is shown and explained below. The samples are taken straight from the entries, so they change when the entries do."
      />
      <p className="mt-3 text-sm">
        <Link href="/abbreviations" className="underline decoration-1 underline-offset-2 hover:text-accent">
          <T bn="সংকেত ও প্রতীক" en="Abbreviations and symbols" />
        </Link>
        {" · "}
        <Link href="/pronunciation" className="underline decoration-1 underline-offset-2 hover:text-accent">
          <T bn="প্রতিবর্ণীকরণ ও উচ্চারণ" en="Transliteration and pronunciation" />
        </Link>
        {" · "}
        <Link href="#unicode" className="underline decoration-1 underline-offset-2 hover:text-accent">
          <T bn={UL.guide.link.bn} en={UL.guide.link.en} />
        </Link>
      </p>

      <Part
        id="views"
        bn="সহজ ও বিস্তারিত"
        en="Simple and Detailed views"
        introBn="প্রতিটি ভুক্তির ওপরে দুটি বোতাম আছে। ‘সহজ’ দেখায় নামটির অর্থ, ধ্বনি ও উৎস। ‘বিস্তারিত’ দেখায় পুরো পণ্ডিতি বিবরণ, আর এই নির্দেশিকা সেটিই ব্যাখ্যা করে।"
        introEn="Two buttons sit at the top of each entry. Simple shows what the name means, how it sounds and where it comes from. Detailed shows the full scholarly account, which is what this guide explains."
      />

      <Part
        id="headword"
        bn="শিরোনাম"
        en="Headword"
        introBn="নামটি বাংলা লিপিতে, পাশে তার প্রচলিত রোমান বানান।"
        introEn="The name in Bengali script, with its everyday Roman spelling beside it."
      >
        <Sample from={example}>
          <HeadwordTitle headword={example.headword} />
        </Sample>
      </Part>

      <Part
        id="summary"
        bn="সারসংক্ষেপ"
        en="Summary lines"
        introBn="নামের ধ্বনি ও ব্যাকরণের সংক্ষিপ্ত হিসাব। ধ্বনির সব পরিমাপ আইপিএ থেকে গণনা করা হয়।"
        introEn="A short account of the name's sound and grammar. Every sound figure is computed from the IPA."
        terms={[
          { bn: "আইপিএ", en: "IPA", textBn: "নামটির বাংলা উচ্চারণ।", textEn: "How the name is pronounced in Bengali." },
          { bn: "কাঠামো", en: "Skeleton", textBn: "দলের নকশা: C ব্যঞ্জন, V স্বর।", textEn: "The syllable pattern: C is a consonant, V a vowel." },
          { bn: "দল", en: "Syllables", textBn: "নামটিতে কয়টি দল আছে।", textEn: "How many syllables the name has." },
          { bn: "মুক্তদল", en: "Open", textBn: "স্বরে শেষ হওয়া দলের অংশ।", textEn: "The share of syllables ending in a vowel." },
          { bn: "নাদগুণ", en: "Sonority", textBn: "ধ্বনিগুলো কতটা অনুরণিত, ১০০-এর মধ্যে।", textEn: "How resonant the sounds are, out of 100." },
          { bn: "মাধুর্য", en: "Sweetness", textBn: "নামটি শুনতে কতটা কোমল, ১০০-এর মধ্যে।", textEn: "How soft the name sounds, out of 100." },
          { bn: "ধ্বনিচরিত্র", en: "Sound", textBn: "এই পরিমাপগুলো থেকে পাওয়া একটি সরল বর্ণনা।", textEn: "A plain description drawn from those figures." },
          { bn: "ব্যাকরণ", en: "Grammar", textBn: "পদ, লিঙ্গ এবং ভুক্তিতে লেখা স্ত্রী ও পুং ব্যবহারের ভাগ।", textEn: "Part of speech, gender, and the entry's split between feminine and masculine use." },
          { bn: "নামের অংশ", en: "Part of a name", textBn: "নামটি সাধারণত পুরো নামের কোন অংশে বসে: প্রথম, মধ্য বা শেষ। সংযোজক ও বদ্ধ অংশ এর কোনোটিই নয়।", textEn: "Where the word usually goes in a full name: first, middle or last. Connectors and bound parts are neither." },
          { bn: "<", en: "<", textBn: "নামটি যে রূপ থেকে এসেছে, তার নিজের লিপিতে।", textEn: "The form the name comes from, in its own script." },
          { bn: LABELS.headword.variants.bn, en: LABELS.headword.variants.en, textBn: "একই নামের অন্য বানান।", textEn: "Other spellings of the same name." },
          { bn: LABELS.headword.confused_with.bn, en: LABELS.headword.confused_with.en, textBn: "দেখতে বা শুনতে কাছাকাছি, কিন্তু আলাদা নাম।", textEn: "A different name that looks or sounds close to this one." },
        ]}
      >
        <Sample from={example}>
          <HeadwordHeader headword={example.headword} phonetics={example.phonetics} />
        </Sample>
      </Part>

      <Part
        id="meaning"
        {...LABELS.sections.definitions}
        introBn={`নামটির প্রতিটি অর্থ আলাদা ক্রমিকে, নিচে ছোট হরফে কোন প্রসঙ্গে অর্থটি চলে। ‘${LABELS.badges.literal.bn}’ লেখা অর্থটি শব্দগুলোর সরাসরি অর্থ। শেষে থাকতে পারে সাংস্কৃতিক টীকা।`}
        introEn={`Each sense of the name is numbered, with the context it belongs to in small type beneath. A sense marked ‘${LABELS.badges.literal.en}’ is what the words themselves say. A cultural note may follow.`}
      >
        <Sample from={example}>
          <DefinitionsApparatus definitions={example.definitions} />
        </Sample>
      </Part>

      <Part
        id="origins"
        {...LABELS.sections.etymology}
        introBn="নামটি কোথা থেকে এসেছে। একই শোনালেও একটি নামের একাধিক স্বাধীন উৎস থাকতে পারে, তাই প্রতিটি ধারা আলাদা দেখানো হয়। প্রধান ধারা খোলা থাকে, বাকিগুলো খুলে দেখতে হয়।"
        introEn="Where the name comes from. A name can have several independent origins that happen to sound alike, so each line of descent is shown separately. The main line is open, and the others open with a click."
        terms={[
          { bn: "প্রথম লাইন", en: "First line", textBn: "নামটির একটি উৎস, না একাধিক।", textEn: "Whether the name has one origin or several." },
          { bn: "সিদ্ধান্ত", en: "Verdict", textBn: "সব ধারা মিলিয়ে সম্পাদকীয় সারকথা।", textEn: "The editorial conclusion across all the lines." },
          { bn: "ধারার পরিচয়", en: "Line details", textBn: "ধারাটির অবস্থান, নিশ্চয়তা ও ভাষাগোষ্ঠী।", textEn: "The line's standing, its confidence and its language family." },
          { bn: "ধাতু", en: "Root", textBn: "পুনর্গঠিত রূপ ও তার ধাতুগোষ্ঠী, অর্থসহ।", textEn: "The reconstructed form and its root family, with their meanings." },
          { bn: "ধাপ", en: "Stages", textBn: "প্রাচীনতম থেকে আধুনিক পর্যন্ত প্রতিটি ধাপের ভাষা, কাল, রূপ ও অর্থ।", textEn: "The language, period, form and meaning at each stage, oldest first." },
          { bn: "অংশ", en: "Parts", textBn: "কোনো রূপ যে অংশগুলো দিয়ে গঠিত, তার ওপরে + চিহ্নে জোড়া। কাটা দাগ দেওয়া অংশটি পরে লোপ পেয়েছে।", textEn: "The parts a form was built from, above it and joined by a +. A struck-through part was later lost." },
          { bn: "নিশ্চয়তা", en: "Confidence", textBn: "প্রমাণ থেকে গণনা করা স্কোর, আর যে প্রমাণ থেকে তা এসেছে।", textEn: "A score computed from the evidence, and the evidence itself." },
        ]}
      >
        <p className="mt-2 text-sm">
          <Link href="/methodology#confidence" className="underline decoration-1 underline-offset-2 hover:text-accent">
            <T bn="নিশ্চয়তার মাত্রা" en="The confidence scale" />
          </Link>
        </p>
        <Sample from={example}>
          <EtymologicalTrajectoryTree
            trajectories={example.etymological_trajectories.slice(0, 2)}
            convergenceType={example.convergence_type}
            verdict={example.editorial_verdict}
          />
        </Sample>
      </Part>

      {withSoundAlikes && (
        <Part
          id="sounds"
          {...LABELS.sections.sound_alikes}
          introBn={`অন্য ভাষার যেসব শব্দ নামটির মতো শোনায়, কিন্তু উৎসের দিক থেকে সম্পর্কিত নয়। ‘কাছাকাছি উচ্চারণ’ মানে ধ্বনি হুবহু এক নয়। ‘${LABELS.trees.word_history.bn}’ শব্দটি নিজে কোথা থেকে এসেছে তা দেখায়, নামটির উৎসের মতো করেই।`}
          introEn={`Words in other languages that sound like the name but aren't related to it by origin. ‘Close match’ means the sounds aren't identical. ‘${LABELS.trees.word_history.en}’ shows where the word itself came from, drawn like the name's origins.`}
        >
          <Sample from={withSoundAlikes}>
            <SoundAlikesSection items={withSoundAlikes.sound_alikes} />
          </Sample>
        </Part>
      )}

      {withFalseEtymology && (
        <Part
          id="false"
          {...LABELS.sections.false_etymologies}
          introBn={`নামটির উৎস নিয়ে প্রচলিত ভুল দাবি: কী দাবি করা হয়, আর কেন তা টেকে না। ‘${LABELS.trees.claimed_path.bn}’ দাবিটি যে বংশধারা কল্পনা করে, তা দেখায়।`}
          introEn={`Common wrong claims about where the name comes from: what is claimed, and why it doesn't hold. ‘${LABELS.trees.claimed_path.en}’ shows the descent the claim imagines.`}
        >
          <Sample from={withFalseEtymology}>
            <PseudoEtymologySection pseudoEtymology={withFalseEtymology.pseudo_etymology} />
          </Sample>
        </Part>
      )}

      {withAttestation && (
        <Part
          id="uses"
          {...LABELS.sections.attestations}
          introBn={`নামটি বা তার উৎসশব্দ যেসব লিখিত উৎসে পাওয়া যায়: গ্রন্থ, লেখক, স্থান ও কাল, তারপর মূল পাঠ, প্রতিবর্ণীকরণ ও অনুবাদ। ‘${LABELS.badges.earliest.bn}’ লেখা উৎসটি জানা উৎসগুলোর মধ্যে সবচেয়ে পুরোনো।`}
          introEn={`Written sources where the name or its source word appears: the work, author, reference and date, then the original text, its transliteration and a translation. The source marked ‘${LABELS.badges.earliest.en}’ is the oldest one known.`}
        >
          <Sample from={withAttestation}>
            <AttestationsSection attestations={withAttestation.attestations.slice(0, 1)} />
          </Sample>
        </Part>
      )}

      <Part
        id="more"
        bn="আরও বিবরণ"
        en="Further details"
        introBn="ভুক্তির শেষে কয়েকটি খোলা-বন্ধ করার অংশ। এগুলো ভুক্তিভেদে আলাদা হতে পারে: নিচের নমুনায় খুলে দেখুন।"
        introEn="Entries end with sections that open and close. Which ones appear varies by entry, and you can open them in the sample below."
        terms={[
          { ...LABELS.sections.phonetic_profile, textBn: "বাংলা ও উৎসরূপের উচ্চারণের তুলনা।", textEn: "The Bengali and source pronunciations compared." },
          { ...LABELS.sections.variants_usage, textBn: "প্রতিটি বানানের ধরন, আর লিঙ্গভেদে ব্যবহারের বর্ণনা।", textEn: "The type of each spelling, and how the name's use varies by gender." },
          { ...LABELS.sections.transliteration, textBn: "অন্য লিপিতে নামটি যেভাবে লেখা হয়।", textEn: "How the name is written in other scripts." },
          { ...LABELS.sections.translation, textBn: "অন্য ভাষায় নামটির অর্থের সমতুল্য শব্দ।", textEn: "Words with the same meaning in other languages." },
          { ...LABELS.sections.cognates, textBn: "বংশগতভাবে বা অন্যভাবে সম্পর্কিত শব্দ।", textEn: "Words related by descent or in another way." },
          { ...LABELS.sections.notable_bearers, textBn: "এই নামের পরিচিত মানুষ বা চরিত্র।", textEn: "Well-known people or figures with this name." },
          {
            ...LABELS.sections.characters,
            textBn: "ভুক্তির প্রতিটি রূপ কোন কোন ইউনিকোড অক্ষরে লেখা, যেমন কার-চিহ্ন বা স্বরচিহ্ন, একে একে।",
            textEn: "The Unicode characters each of the entry's forms is written with, such as vowel signs and points, one by one.",
          },
        ]}
      >
        <Sample from={example}>
          <CollapsibleTables
            headword={example.headword}
            phonetics={example.phonetics}
            transliterations={getTransliterationSatellite(example.slug)}
            translations={getTranslationSatellite(example.slug)}
            cognates={example.cognates_and_parallels}
            notableEntities={example.notable_entities}
            forms={entryForms(example)}
          />
        </Sample>
      </Part>

      {/* The Unicode section's terms, from data/unicode-labels.json: each label with a description. */}
      <Part id="unicode" {...guideHeading(UL.guide.map)} introBn={UL.guide.map_intro.bn} introEn={UL.guide.map_intro.en} terms={UNICODE_MAP_TERMS} />
      <Part id="unihan" {...guideHeading(UL.guide.unihan)} introBn={UL.cards.unihan.about.bn} introEn={UL.cards.unihan.about.en} terms={termsOf(UL.unihan)} />
      <Part
        id="unikemet"
        {...guideHeading(UL.guide.unikemet)}
        introBn={UL.cards.unikemet.about.bn}
        introEn={UL.cards.unikemet.about.en}
        terms={termsOf(UL.unikemet)}
      />
      <Part id="han-characters" {...guideHeading(UL.guide.han)} introBn={UL.guide.han_intro.bn} introEn={UL.guide.han_intro.en} terms={UNICODE_HAN_TERMS} />
      <Part id="cuneiform" {...guideHeading(UL.guide.cuneify)} introBn={UL.guide.cuneify_intro.bn} introEn={UL.guide.cuneify_intro.en} terms={UNICODE_CUNEIFORM_TERMS} />
    </PageShell>
  );
}
