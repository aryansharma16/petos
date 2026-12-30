/** Money is stored in whole minor units (paise, cents); see "Modelling rules" in docs/PLAN.md. */

/** How many digits after the decimal point a currency uses: 2 for INR, 0 for JPY. */
export function fractionDigits(currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

/** Text typed into an amount field, such as "1,200.50". */
export const AMOUNT_PATTERN = /^\d{1,3}(,?\d{3})*(\.\d{1,2})?$|^\d+(\.\d{1,2})?$/;

/** "1,200.50" in INR becomes 120050. Null when the text isn't an amount or has too many decimals. */
export function toMinor(text: string, currency: string): number | null {
  const clean = text.trim();
  if (!AMOUNT_PATTERN.test(clean)) return null;
  const [whole, part = ""] = clean.replaceAll(",", "").split(".");
  const digits = fractionDigits(currency);
  if (part.length > digits) return null;
  const minor = Number(whole) * 10 ** digits + Number(part.padEnd(digits, "0") || 0);
  return Number.isSafeInteger(minor) ? minor : null;
}

/** 120050 in INR becomes "1200.50", for putting back into a form. */
export function minorToInput(minor: number, currency: string) {
  const digits = fractionDigits(currency);
  return digits === 0 ? String(minor) : (minor / 10 ** digits).toFixed(digits);
}

/** "₹1,200.50". The same on the server and in every browser. */
export function formatMoney(minor: number, currency: string) {
  const digits = fractionDigits(currency);
  return new Intl.NumberFormat("en", { style: "currency", currency }).format(minor / 10 ** digits);
}
