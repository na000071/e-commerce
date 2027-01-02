import { formatMoney } from "@/lib/money";

/** "minSubtotalCents" becomes "min subtotal". */
const nameOf = (key: string) =>
  key
    .replace(/Cents$/, "")
    .replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)
    .trim();

/** Turns the details of a recorded change into a short line people can read. */
export function describeChange(value: unknown, key = ""): string {
  if (value === null || value === undefined || value === "") return "none";
  if (typeof value === "number") return key.endsWith("Cents") ? formatMoney(value) : String(value);
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (Array.isArray(value)) {
    if (key === "prices") return describePrices(value);
    return value.map((item) => describeChange(item)).join("; ") || "none";
  }
  if (typeof value !== "object") return String(value);

  const details = value as Record<string, unknown>;
  if ("from" in details && "to" in details) return `${describeChange(details.from)} to ${describeChange(details.to)}`;
  return Object.entries(details)
    .filter(([, item]) => item !== null && !isUnchanged(item))
    .map(([name, item]) => `${nameOf(name)}: ${describeChange(item, name)}`)
    .join(", ");
}

function isUnchanged(item: unknown): boolean {
  if (typeof item !== "object" || item === null) return false;
  return "from" in item && "to" in item && item.from === item.to;
}

/** Only the prices that changed. */
function describePrices(prices: { sku: string; from: number | null; to: number }[]): string {
  const changed = prices.filter(({ from, to }) => from !== to);
  if (!changed.length) return "unchanged";
  return changed.map(({ sku, from, to }) => `${sku} ${from ? `${formatMoney(from)} to ` : ""}${formatMoney(to)}`).join("; ");
}
