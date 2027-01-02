/** Reads the search, status and page of an admin list from the web address. */
export function readListQuery<Status extends string>(
  params: Record<string, string | string[] | undefined>,
  statuses: readonly Status[] = [],
) {
  const one = (name: string) => (typeof params[name] === "string" ? params[name] : "");
  const page = Number(one("page"));
  const search = one("search").trim().slice(0, 100);
  const status = statuses.find((known) => known === one("status"));
  return {
    search,
    status,
    page: Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1,
    hrefFor: (path: string) => (number: number) => {
      const query = new URLSearchParams({
        ...(search && { search }),
        ...(status && { status }),
        page: String(number),
      });
      return `${path}?${query}`;
    },
  };
}
