export type FieldError = "required" | "too_long" | "phone" | "email" | "transaction" | "transaction_used";
export type Fields = Record<string, string>;
export type FieldErrors = Record<string, FieldError>;
export type Validated<T> = { ok: true; data: T } | { ok: false; errors: FieldErrors };

export interface EntryRequest {
  requested_name: string;
  notes: string;
  name: string;
  phone: string;
  email: string;
  transaction_id: string;
}

export type FeedbackKind = "general" | "question";

/** The pillars, as feedback names the one it's about; empty for প্রত্ন as a whole. */
export const FEEDBACK_PILLARS = ["shastra", "kosha", "krama", "lipi"] as const;

export interface Feedback {
  kind: FeedbackKind;
  /** The pillar it's about, as chosen in the form; empty for the site as a whole. */
  pillar: (typeof FEEDBACK_PILLARS)[number] | "";
  /** Empty unless it was sent from an entry's pop-up with the box ticked. */
  entry: string;
  /** The page it was sent from, an address on the site, when the box for it was ticked. */
  page: string;
  message: string;
  name: string;
  email: string;
}

const LIMITS: Record<string, number> = {
  requested_name: 120,
  name: 120,
  email: 254,
  notes: 2000,
  message: 5000,
};

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** Bengali keyboards type Bengali digits, which are the same number to the reader. */
export function toAsciiDigits(value: string): string {
  return value.replace(/[০-৯]/g, (digit) => String(BN_DIGITS.indexOf(digit)));
}

/** Returns a Bangladeshi mobile as 01XXXXXXXXX, or a foreign number in +-prefixed form. */
export function normalizePhone(value: string): string | null {
  const compact = toAsciiDigits(value).replace(/[\s()-]/g, "");
  const local = compact.match(/^(?:\+?88)?(01[3-9]\d{8})$/);
  if (local) return local[1];
  return /^\+(?!88)[1-9]\d{6,14}$/.test(compact) ? compact : null;
}

/** bKash IDs are short and alphanumeric. Kept loose so a real ID is never turned away. */
export function normalizeTransactionId(value: string): string | null {
  const compact = toAsciiDigits(value).replace(/\s/g, "").toUpperCase();
  return /^[A-Z0-9]{8,12}$/.test(compact) ? compact : null;
}

const isEmail = (value: string) => value.length <= LIMITS.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/** Checks the plain text fields: `required` must be filled, and none may run past its limit. */
function checkText(fields: Fields, required: string[], optional: string[]) {
  const errors: FieldErrors = {};
  const text: Fields = {};
  for (const key of [...required, ...optional]) {
    text[key] = (fields[key] ?? "").trim();
    if (required.includes(key) && !text[key]) errors[key] = "required";
    else if (text[key].length > (LIMITS[key] ?? Infinity)) errors[key] = "too_long";
  }
  return { text, errors };
}

export function validateRequest(fields: Fields): Validated<EntryRequest> {
  const { text, errors } = checkText(fields, ["requested_name", "name"], ["notes"]);

  const rawPhone = (fields.phone ?? "").trim();
  const phone = normalizePhone(rawPhone);
  if (!rawPhone) errors.phone = "required";
  else if (!phone) errors.phone = "phone";

  const email = (fields.email ?? "").trim();
  if (!email) errors.email = "required";
  else if (!isEmail(email)) errors.email = "email";

  const rawTransaction = (fields.transaction_id ?? "").trim();
  const transactionId = normalizeTransactionId(rawTransaction);
  if (!rawTransaction) errors.transaction_id = "required";
  else if (!transactionId) errors.transaction_id = "transaction";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    data: {
      requested_name: text.requested_name,
      notes: text.notes,
      name: text.name,
      phone: phone!,
      email,
      transaction_id: transactionId!,
    },
  };
}

/** An address on this site (a path, with its query and fragment), or nothing. */
function sitePath(value: string): string {
  const path = value.trim();
  return path.length <= 300 && /^\/(?!\/)[^\s<>"'\\]*$/.test(path) ? path : "";
}

/** `knownEntries` keeps a tampered slug out of the record; such feedback counts as general. */
export function validateFeedback(fields: Fields, knownEntries: string[]): Validated<Feedback> {
  const { text, errors } = checkText(fields, ["message"], ["name"]);

  const email = (fields.email ?? "").trim();
  if (email && !isEmail(email)) errors.email = "email";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const entry = (fields.entry ?? "").trim();
  return {
    ok: true,
    data: {
      kind: fields.kind === "question" ? "question" : "general",
      pillar: FEEDBACK_PILLARS.find((pillar) => pillar === fields.pillar) ?? "",
      entry: knownEntries.includes(entry) ? entry : "",
      page: sitePath(fields.page ?? ""),
      message: text.message,
      name: text.name,
      email,
    },
  };
}
