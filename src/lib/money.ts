/**
 * Money is always an integer in the currency's smallest unit (cents for CAD),
 * so totals never pick up floating-point rounding errors.
 */
export type CurrencyCode = "CAD";

export function formatMoney(
  minorUnits: number,
  currency: CurrencyCode = "CAD",
  locale = "en-CA",
): string {
  if (!Number.isSafeInteger(minorUnits)) {
    throw new RangeError(`Money must be a whole number of minor units, received ${minorUnits}`);
  }
  const formatter = new Intl.NumberFormat(locale, { style: "currency", currency });
  const digits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
  return formatter.format(minorUnits / 10 ** digits);
}
