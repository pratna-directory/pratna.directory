/**
 * Just enough of Text-Fabric's plain-text format (the ETCBC's and DT-UCPH's corpora: the Samaritan Pentateuch) to
 * read a corpus's words into verses. A feature file is its metadata (lines starting @), an empty line, then a
 * value a line: for the node after the last, or, after a tab, for the node or nodes the line names (5, 5-9, 5,7).
 */
import fs from "node:fs";
import path from "node:path";

function* lines(file: string): Generator<[nodes: number[] | null, value: string]> {
  const all = fs.readFileSync(file, "utf8").split("\n");
  let at = 0;
  while (at < all.length && all[at].startsWith("@")) at++;
  at++; // the empty line after the metadata
  for (; at < all.length; at++) {
    const line = all[at].replace(/\r$/, "");
    if (at === all.length - 1 && line === "") break;
    const tab = line.indexOf("\t");
    if (tab < 0) yield [null, line];
    else yield [nodesOf(line.slice(0, tab)), line.slice(tab + 1)];
  }
}

/** The nodes a line or an edge names: 5, 5-9, 5,7-8. */
function nodesOf(spec: string): number[] {
  return spec.split(",").flatMap((part) => {
    const [from, to] = part.split("-").map(Number);
    return to === undefined ? [from] : Array.from({ length: to - from + 1 }, (_, at) => from + at);
  });
}

/** A node feature: each node's value. */
export function readFeature(dir: string, name: string): Map<number, string> {
  const values = new Map<number, string>();
  let last = 0;
  for (const [nodes, value] of lines(path.join(dir, `${name}.tf`))) {
    for (const node of nodes ?? [last + 1]) {
      values.set(node, value);
      last = node;
    }
  }
  return values;
}

/** The node types, as ranges: otype.tf's "1-399393\tsign". */
export function readTypes(dir: string): Array<{ type: string; from: number; to: number }> {
  const out: Array<{ type: string; from: number; to: number }> = [];
  for (const [nodes, value] of lines(path.join(dir, "otype.tf"))) {
    if (!nodes) continue;
    out.push({ type: value, from: nodes[0], to: nodes.at(-1)! });
  }
  return out;
}

/** Each node's slots, as its first and last: oslots.tf, the edge from a node to the slots it spans. */
export function readSlots(dir: string): Map<number, [number, number]> {
  const out = new Map<number, [number, number]>();
  let last = 0;
  for (const [nodes, value] of lines(path.join(dir, "oslots.tf"))) {
    // An edge line is "node\tslots", or "slots" alone for the node after the last; a book spans 100,000 slots, so
    // only the ends of its ranges are read.
    const node = nodes ? nodes[0] : last + 1;
    const ends = value.split(",").flatMap((part) => part.split("-").map(Number));
    out.set(node, [Math.min(...ends), Math.max(...ends)]);
    last = node;
  }
  return out;
}
