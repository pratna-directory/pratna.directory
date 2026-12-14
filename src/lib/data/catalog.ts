/**
 * The indexes behind the Browse and Languages pages, worked out from entries that are passed in, so
 * they stay pure and testable. Rejected lines of descent never count as a name's root or language.
 */
import type { EtymologicalTrajectory, PratnakoshaEntry, TrajectoryStatus } from "@/types/pratnakosha";
import { LANGUAGES } from "../reference/languages.ts";
import { allStages } from "./stages.ts";

export interface NameRef {
  slug: string;
  bn: string;
  latin: string;
}

const REJECTED: TrajectoryStatus[] = ["folk_conflation", "spurious_grammatical_borrowing"];
const bengaliOrder = new Intl.Collator("bn");

function nameRef(entry: PratnakoshaEntry): NameRef {
  return { slug: entry.slug, bn: entry.headword.target_script.text, latin: entry.headword.latin_script };
}

function acceptedLines(entry: PratnakoshaEntry): EtymologicalTrajectory[] {
  return entry.etymological_trajectories.filter((line) => !REJECTED.includes(line.status));
}

function addName(names: NameRef[], name: NameRef) {
  if (!names.some((existing) => existing.slug === name.slug)) names.push(name);
}

function byBengali(a: NameRef, b: NameRef): number {
  return bengaliOrder.compare(a.bn, b.bn);
}

/** Rows in Bengali alphabetical order, under the letter each one starts with. */
export function groupByInitial<T extends { bn: string }>(rows: T[]): Array<{ letter: string; rows: T[] }> {
  // A bound part like -আল files under its first letter, not under the hyphen.
  const key = (row: T) => row.bn.replace(/^-+/, "");
  const sorted = rows.filter((row) => key(row)).sort((a, b) => bengaliOrder.compare(key(a), key(b)));
  const groups: Array<{ letter: string; rows: T[] }> = [];
  for (const row of sorted) {
    const letter = Array.from(key(row))[0];
    const last = groups[groups.length - 1];
    if (last?.letter === letter) last.rows.push(row);
    else groups.push({ letter, rows: [row] });
  }
  return groups;
}

/** Entries that name this one as a cognate, but that this entry doesn't list back. */
export function linkedFrom(entries: PratnakoshaEntry[], entry: PratnakoshaEntry): NameRef[] {
  const listedHere = new Set(entry.cognates_and_parallels.map((cognate) => cognate.entry_slug));
  return entries
    .filter(
      (other) =>
        other.slug !== entry.slug &&
        !listedHere.has(other.slug) &&
        other.cognates_and_parallels.some((cognate) => cognate.entry_slug === entry.slug)
    )
    .map(nameRef)
    .sort(byBengali);
}

export interface RootGroup {
  root: string;
  gloss?: EtymologicalTrajectory["root_family_gloss"];
  names: NameRef[];
}

/** Names under each root family, ignoring leading *, √ and capitals when sorting. */
export function rootIndex(entries: PratnakoshaEntry[]): RootGroup[] {
  const groups = new Map<string, RootGroup>();
  for (const entry of entries) {
    for (const line of acceptedLines(entry)) {
      if (!line.root_family) continue;
      const group = groups.get(line.root_family) ?? { root: line.root_family, gloss: line.root_family_gloss, names: [] };
      addName(group.names, nameRef(entry));
      groups.set(line.root_family, group);
    }
  }
  const sortKey = (root: string) => root.replace(/[*√]/g, "").toLowerCase();
  return [...groups.values()]
    .map((group) => ({ ...group, names: group.names.sort(byBengali) }))
    .sort((a, b) => sortKey(a.root).localeCompare(sortKey(b.root)));
}

export interface LanguageGroup {
  code: string;
  names: NameRef[];
}

/** Keeps the family order of the language table. A code missing from it sorts last. */
function inTableOrder(groups: Map<string, NameRef[]>): LanguageGroup[] {
  const order = Object.keys(LANGUAGES);
  const position = (code: string) => (order.includes(code) ? order.indexOf(code) : order.length);
  return [...groups.entries()]
    .sort(([a], [b]) => position(a) - position(b))
    .map(([code, names]) => ({ code, names: names.sort(byBengali) }));
}

/** The earliest stage of a line that was actually written down. */
export function originLanguage(line: EtymologicalTrajectory): string | undefined {
  const stage = line.transmission_path.find(
    (node) => !LANGUAGES[node.lang_iso]?.reconstructed && !node.form.startsWith("*")
  );
  return stage?.lang_iso;
}

/** Names under the language each accepted line first appears in. */
export function originIndex(entries: PratnakoshaEntry[]): LanguageGroup[] {
  const groups = new Map<string, NameRef[]>();
  for (const entry of entries) {
    for (const line of acceptedLines(entry)) {
      const code = originLanguage(line);
      if (!code) continue;
      const names = groups.get(code) ?? [];
      addName(names, nameRef(entry));
      groups.set(code, names);
    }
  }
  return inTableOrder(groups);
}

/** Names under every language that appears at any stage of an accepted line. */
export function languageIndex(entries: PratnakoshaEntry[]): LanguageGroup[] {
  const groups = new Map<string, NameRef[]>();
  for (const entry of entries) {
    for (const line of acceptedLines(entry)) {
      for (const node of allStages(line.transmission_path)) {
        const names = groups.get(node.lang_iso) ?? [];
        addName(names, nameRef(entry));
        groups.set(node.lang_iso, names);
      }
    }
  }
  return inTableOrder(groups);
}
