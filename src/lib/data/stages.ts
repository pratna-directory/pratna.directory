import type { TransmissionNode } from "@/types/pratnakosha";

/** Every stage of a path, including the parts that merge into its stages, at any depth. */
export function allStages(path: TransmissionNode[]): TransmissionNode[] {
  return path.flatMap((node) => [node, ...(node.parts ?? []).flatMap(allStages)]);
}

/** A starred form is a reconstruction, which the simple view leaves out unless it's a root. */
const shownSimply = (node: TransmissionNode) => node.root || !node.form?.startsWith("*");

/** What a general reader can follow: real attested forms and roots, without other reconstructions or repeats. */
export function readableStages(path: TransmissionNode[]): TransmissionNode[] {
  return path.filter((node, index) => shownSimply(node) && node.form !== path[index - 1]?.form);
}

/** Roots anywhere in a path, including in the parts its forms were built from. */
export function rootStages(path: TransmissionNode[]): TransmissionNode[] {
  return allStages(path).filter((node) => node.root && node.form);
}

/**
 * A word's own history for the simple view, as for a sound-alike or a false etymology: its attested
 * forms, keeping a form that repeats when its language changes (Sanskrit সমীর, then Bengali সমীর).
 * Reconstructions come back only if there are fewer than two attested forms to show.
 */
export function historyStages(path: TransmissionNode[]): TransmissionNode[] {
  const distinct = (nodes: TransmissionNode[]) =>
    nodes.filter((node, index) => !(node.form === nodes[index - 1]?.form && node.language === nodes[index - 1]?.language));
  const attested = distinct(path.filter(shownSimply));
  return attested.length >= 2 ? attested : distinct(path);
}
