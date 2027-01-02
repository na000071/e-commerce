import type { Availability } from "./types";

type Stock = { onHand: number; reserved: number; lowStockThreshold: number } | null;

/** Units a shopper can buy now: what exists, less what others are paying for. */
export function unitsForSale(stock: Stock): number {
  return stock ? Math.max(0, stock.onHand - stock.reserved) : 0;
}

export function toAvailability(stock: Stock): Availability {
  const units = unitsForSale(stock);
  if (!stock || units === 0) return "out_of_stock";
  return units <= stock.lowStockThreshold ? "low_stock" : "in_stock";
}
