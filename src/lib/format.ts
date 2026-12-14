const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

export function toBnDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

/** Attestation dates are stored as a signed CE year or as free text. */
export function formatEra(value: number | string): string {
  if (typeof value !== "number") return value;
  return value < 0 ? `${Math.abs(value)} BCE` : `${value} CE`;
}
