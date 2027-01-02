export const sortOptions = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price, low to high" },
  { value: "price-desc", label: "Price, high to low" },
  { value: "name", label: "Name, A to Z" },
] as const;

export type SortValue = (typeof sortOptions)[number]["value"];

export type CatalogQuery = {
  search?: string;
  category?: string;
  minCents?: number;
  maxCents?: number;
  inStockOnly: boolean;
  sort: SortValue;
  page: number;
};

export type RawSearchParams = Record<string, string | string[] | undefined>;

const maxSearchLength = 80;

function parseDollars(value: string | undefined): number | undefined {
  if (!value || !/^\d{1,6}(\.\d{1,2})?$/.test(value)) return undefined;
  return Math.round(Number(value) * 100);
}

/** Turns the web address into a safe query. Anything invalid is ignored, never an error. */
export function parseCatalogQuery(params: RawSearchParams): CatalogQuery {
  const read = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
  };

  let minCents = parseDollars(read("min"));
  let maxCents = parseDollars(read("max"));
  if (minCents !== undefined && maxCents !== undefined && minCents > maxCents) {
    [minCents, maxCents] = [maxCents, minCents];
  }
  const page = read("page");

  return {
    search: read("q")?.slice(0, maxSearchLength),
    category: read("category"),
    minCents,
    maxCents,
    inStockOnly: read("stock") === "in",
    sort: sortOptions.find((option) => option.value === read("sort"))?.value ?? "featured",
    page: page && /^[1-9]\d{0,4}$/.test(page) ? Number(page) : 1,
  };
}

/** Later pages keep their own address for search engines. Filtered views point to the full list. */
export function preferredHref(basePath: string, query: CatalogQuery): string {
  const { page } = query;
  const href = catalogHref(basePath, { inStockOnly: false, sort: "featured", page });
  return catalogHref(basePath, query) === href ? href : basePath;
}

/** The reverse of parseCatalogQuery. Default values are left out to keep addresses short. */
export function catalogHref(
  basePath: string,
  query: CatalogQuery,
  changes: Partial<CatalogQuery> = {},
): string {
  const next = { ...query, ...changes };
  const params = new URLSearchParams();
  if (next.search) params.set("q", next.search);
  if (next.category) params.set("category", next.category);
  if (next.minCents !== undefined) params.set("min", String(next.minCents / 100));
  if (next.maxCents !== undefined) params.set("max", String(next.maxCents / 100));
  if (next.inStockOnly) params.set("stock", "in");
  if (next.sort !== "featured") params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));
  const search = params.toString();
  return search ? `${basePath}?${search}` : basePath;
}
