/** Days start and end in the shop's own time zone, wherever the server is. */
export const shopTimeZone = "America/Toronto";

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: shopTimeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const hourFormat = new Intl.DateTimeFormat("en-CA", { timeZone: shopTimeZone, hour: "2-digit", hourCycle: "h23" });
const momentFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: shopTimeZone,
  dateStyle: "medium",
  timeStyle: "short",
});

/** The shop's date at a moment, as YYYY-MM-DD. */
export function shopDay(date: Date): string {
  const part = (type: string) => dayFormat.formatToParts(date).find((item) => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** The first moment of a day written as YYYY-MM-DD. Midnight is 4 or 5 hours behind UTC. */
export function startOfShopDay(day: string): Date {
  const utcMidnight = Date.parse(`${day}T00:00:00Z`);
  const [summer, winter] = [4, 5].map((hours) => new Date(utcMidnight + hours * 3_600_000)) as [Date, Date];
  return Number(hourFormat.format(summer)) === 0 ? summer : winter;
}

export function addDays(day: string, count: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + count * 86_400_000).toISOString().slice(0, 10);
}

export const formatMoment = (date: Date) => momentFormat.format(date);
