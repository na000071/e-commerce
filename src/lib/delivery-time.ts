export function deliveryTime({ minDays, maxDays }: { minDays: number | null; maxDays: number | null }): string {
  if (minDays === null || maxDays === null) return "";
  return minDays === maxDays ? `${maxDays} days` : `${minDays} to ${maxDays} days`;
}
