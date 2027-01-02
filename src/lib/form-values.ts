/** Reads typed form values. NaN means "not a valid number", which every input rule then refuses. */

export const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

/** Dollars, such as 18.50, as whole cents. */
export function cents(form: FormData, name: string): number {
  const value = text(form, name).replace(/^\$\s*/, "");
  // Without the strict thousands rule, a French-style "12,50" would become $1,250.
  if (!/^(\d{1,3}(,\d{3})+|\d{1,7})(\.\d{1,2})?$/.test(value)) return NaN;
  const [dollars = "0", part = ""] = value.replaceAll(",", "").split(".");
  return Number(dollars) * 100 + Number(part.padEnd(2, "0"));
}

export function wholeNumber(form: FormData, name: string): number {
  const value = text(form, name);
  return /^[+-]?\d{1,9}$/.test(value) ? Number(value) : NaN;
}

/** For fields that may be left empty. */
export const optional = <Value>(form: FormData, name: string, read: (form: FormData, name: string) => Value) =>
  text(form, name) ? read(form, name) : null;

/** How many numbered groups, such as sizes.0.name, a form holds. */
export function rowCount(form: FormData, name: string): number {
  const indexes = [...form.keys()].flatMap((key) => key.match(new RegExp(`^${name}\\.(\\d{1,3})\\.`))?.[1] ?? []);
  return indexes.length ? Math.max(...indexes.map(Number)) + 1 : 0;
}

/** Cents as a value for a price field. */
export const toPriceField = (amount: number | null | undefined) => (amount == null ? "" : (amount / 100).toFixed(2));
