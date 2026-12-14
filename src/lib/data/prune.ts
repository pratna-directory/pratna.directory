/**
 * Clears blank values out of a data file as it loads, so a field left empty while editing behaves
 * like a field that was never there: no empty rows on the page, and no duplicate React keys.
 */

/** Whether a value holds nothing. Numbers and booleans always count as something, even 0 and false. */
export function isBlank(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.every(isBlank);
  if (typeof value === "object") return Object.values(value).every(isBlank);
  return false;
}

/**
 * The field a list item exists to show. An item without it has nothing to display, however many of
 * its other fields are filled in: a variant with a type but no text, say. Earlier names win, so a
 * transmission stage is judged by its form and not by its optional gloss.
 */
const DEFINING_FIELDS = [
  "text",
  "term",
  "form",
  "forms",
  "representation",
  "original_script",
  "name",
  "gloss",
  "terms",
  "languages",
];

function lacksDefiningField(item: unknown): boolean {
  if (typeof item !== "object" || item === null || Array.isArray(item)) return false;
  const field = DEFINING_FIELDS.find((name) => name in item);
  return field !== undefined && isBlank((item as Record<string, unknown>)[field]);
}

/**
 * Whitespace-only strings become "", and list items that are blank or lack their defining field are
 * dropped. Object keys are kept, so required fields stay readable as "".
 */
export function pruneBlanks<T>(value: T): T;
export function pruneBlanks(value: unknown): unknown {
  if (typeof value === "string") return value.trim() === "" ? "" : value;
  if (Array.isArray(value)) {
    return value.map((item) => pruneBlanks(item)).filter((item) => !isBlank(item) && !lacksDefiningField(item));
  }
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, pruneBlanks(item)]));
  }
  return value;
}
