import { ON_DEMAND_FONTS } from "../fonts/onDemand.ts";

/**
 * Scripts whose fonts are part of the site's own bundle. src/lib/scripts/registry.ts must have a
 * profile for each, and TypeScript holds the two to the same list.
 */
export const BUILT_IN_SCRIPTS = ["Beng", "Latn", "Aran", "Arab", "Deva", "Hebr", "Copt", "Phli", "Egyp", "Grek", "Cyrl"] as const;

export type BuiltInScript = (typeof BUILT_IN_SCRIPTS)[number];

/** Every ISO 15924 script code the site has a font for: built in, or loaded on demand. */
export const KNOWN_SCRIPTS: ReadonlySet<string> = new Set([...BUILT_IN_SCRIPTS, ...Object.keys(ON_DEMAND_FONTS)]);
