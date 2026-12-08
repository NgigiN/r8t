import { INVALID, type Read } from "@/server/form-read";

/** The largest cost things.cost_minor holds. */
const MAX_MINOR = 2_147_483_647;

let known: Set<string> | null = null;

/** The minor digits of an ISO 4217 code (2 for KES, 0 for JPY), or null for a code Intl doesn't know. */
export function currencyDigits(code: string): number | null {
  known ??= new Set(Intl.supportedValuesOf("currency"));
  if (!known.has(code)) return null;
  return new Intl.NumberFormat("en", { style: "currency", currency: code }).resolvedOptions()
    .maximumFractionDigits!;
}

/**
 * A cost as whole minor units. Spaces are ignored, a comma before exactly
 * three digits groups thousands, and then a point, or a final comma before one
 * or two digits, is the decimal mark: "1,250" is a thousand and more, "12,50"
 * is twelve and a half. No amount is no cost, whatever the currency.
 */
export function parseCost(
  amount: string,
  currency: string,
): Read<{ minor: number; currency: string } | null> {
  const compact = amount.replace(/\s/g, "");
  if (compact === "") return null;
  const code = currency.trim().toUpperCase();
  const digits = currencyDigits(code);
  if (digits === null) return INVALID;
  const ungrouped = compact.replace(/,(?=\d{3}(?!\d))/g, "");
  const decimal = /^\d+,\d{1,2}$/.test(ungrouped) ? ungrouped.replace(",", ".") : ungrouped;
  const match = /^(\d+)(?:\.(\d+))?$/.exec(decimal);
  if (!match) return INVALID;
  const fraction = match[2] ?? "";
  if (fraction.length > digits) return INVALID;
  const minor = Number(match[1]) * 10 ** digits + Number(fraction.padEnd(digits, "0") || "0");
  return Number.isSafeInteger(minor) && minor <= MAX_MINOR ? { minor, currency: code } : INVALID;
}

/** A stored cost for reading: "KES 1,250.00". */
export function formatCost(minor: number, currency: string): string {
  const digits = currencyDigits(currency) ?? 2;
  return new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "code" }).format(
    minor / 10 ** digits,
  );
}

/** A stored cost as the form shows it again: "1250.50". */
export function costInputValue(minor: number, currency: string): string {
  const digits = currencyDigits(currency) ?? 2;
  return (minor / 10 ** digits).toFixed(digits);
}
