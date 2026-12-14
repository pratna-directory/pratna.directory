import type { PratnakoshaEntry, StoredEntry } from "@/types/pratnakosha";
import { deriveConfidence } from "@/lib/linguistics/confidence";
import { derivePhonetics } from "@/lib/linguistics/phonotactics";
import { isBlank, pruneBlanks } from "./prune";

/**
 * An entry as stored in its file, made ready for the page: blank fields dropped, and the sound
 * figures and confidence scores worked out. Reads no files, so the admin preview can use it too.
 */
export function prepareEntry(raw: StoredEntry): PratnakoshaEntry {
  const stored = pruneBlanks(raw);
  return {
    ...stored,
    phonetics: derivePhonetics(stored.phonetics),
    etymological_trajectories: (stored.etymological_trajectories ?? [])
      // Its evidence holds a true/false flag, so an emptied trajectory never counts as blank by itself.
      .filter((trajectory) => !isBlank(trajectory.classification_label) || trajectory.transmission_path?.length > 0)
      .map((trajectory) => ({
        ...trajectory,
        confidence: deriveConfidence(trajectory.confidence),
      })),
  };
}

/** Whether readers can see the entry. Only `"published": false` hides one. */
export function isPublished(entry: { published?: boolean }): boolean {
  return entry.published !== false;
}
