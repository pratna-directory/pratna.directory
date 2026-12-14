/** The written forms in an entry, for taking each apart into its characters. */
import type { PratnakoshaEntry } from "@/types/pratnakosha";
import { allStages } from "../data/stages.ts";

export type FormRole = "headword" | "source" | "variant" | "stage" | "sound_alike" | "false_etymology" | "cognate" | "confused";

export interface EntryForm {
  text: string;
  script?: string;
  role: FormRole;
  /** Its language as the entry names it, for a stage or a sound-alike. */
  language?: string;
  /** Its language code, where the entry gives a code rather than a name. */
  lang?: string;
}

/** Marks of the dictionary's own notation, not of the form: a reconstruction's star, a root's hyphens, spaces. */
const NOTATION = /^[\s*\-]$/u;

/** The characters of a form worth looking at one by one, in order, as code points. */
export function formCharacters(text: string): number[] {
  return [...text].filter((char) => !NOTATION.test(char)).map((char) => char.codePointAt(0)!);
}

/**
 * Every distinct form in the entry that has a character beyond plain ASCII: the headword, its source, its
 * spelling variants, every stage of every etymology, parts included, then the sound-alikes and false
 * etymologies with the stages of their trees, the cognates, and the names it can be confused with. Plain
 * Latin spellings tell nothing new character by character, so they're left out, and so are quotations,
 * which are sentences rather than forms.
 */
export function entryForms(
  entry: Pick<PratnakoshaEntry, "headword" | "etymological_trajectories"> &
    Partial<Pick<PratnakoshaEntry, "sound_alikes" | "pseudo_etymology" | "cognates_and_parallels">>
): EntryForm[] {
  const found: EntryForm[] = [];
  const seen = new Set<string>();
  const add = (form: EntryForm) => {
    const text = form.text?.trim();
    if (!text || seen.has(text) || !/[^\x00-\x7F]/.test(text)) return;
    seen.add(text);
    found.push({ ...form, text });
  };
  const { headword } = entry;
  add({ text: headword.target_script.text, script: "Beng", role: "headword" });
  add({ text: headword.source_script?.text, script: headword.source_script?.script, role: "source" });
  for (const variant of headword.orthography?.variants ?? []) add({ text: variant.text, script: variant.script, role: "variant" });
  for (const trajectory of entry.etymological_trajectories ?? []) {
    for (const stage of allStages(trajectory.transmission_path ?? [])) {
      add({ text: stage.form, script: stage.script_iso, role: "stage", language: stage.language });
    }
  }
  for (const sound of entry.sound_alikes ?? []) {
    for (const form of sound.forms ?? []) add({ text: form.text, script: sound.script, role: "sound_alike", language: sound.language });
    for (const stage of allStages(sound.transmission_path ?? [])) {
      add({ text: stage.form, script: stage.script_iso, role: "sound_alike", language: stage.language });
    }
  }
  for (const branch of entry.pseudo_etymology?.branches ?? []) {
    for (const form of branch.forms ?? []) add({ text: form.text, script: branch.script, role: "false_etymology", lang: branch.lang });
    for (const stage of allStages(branch.transmission_path ?? [])) {
      add({ text: stage.form, script: stage.script_iso, role: "false_etymology", language: stage.language });
    }
  }
  for (const cognate of entry.cognates_and_parallels ?? []) add({ text: cognate.term, script: cognate.script, role: "cognate", lang: cognate.lang });
  for (const name of headword.orthography?.confused_with ?? []) add({ text: name.text, script: "Beng", role: "confused" });
  return found;
}

/** Whether a form is in Unicode's composed normal form (NFC), as text on the web is expected to be. */
export const isNfc = (text: string) => text === text.normalize("NFC");
