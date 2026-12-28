import { describe, expect, test } from "vitest";
import { catalogHref, parseCatalogQuery, type RawSearchParams } from "./catalog-query";

const defaults = parseCatalogQuery({});

describe("parseCatalogQuery", () => {
  test("uses safe defaults", () => {
    expect(defaults).toEqual({ inStockOnly: false, sort: "featured", page: 1 });
  });

  test("reads every filter", () => {
    expect(
      parseCatalogQuery({ q: " soap ", category: "body-care", min: "10", max: "24.99", stock: "in", sort: "newest", page: "2" }),
    ).toEqual({ search: "soap", category: "body-care", minCents: 1000, maxCents: 2499, inStockOnly: true, sort: "newest", page: 2 });
  });

  test.each<RawSearchParams>([
    { page: "0" },
    { page: "-1" },
    { page: "1.5" },
    { page: "abc" },
    { min: "-5" },
    { max: "1e9" },
    { min: "NaN" },
    { sort: "constructor" },
    { stock: "maybe" },
    { q: "   " },
  ])("ignores invalid input %j", (params) => {
    expect(parseCatalogQuery(params)).toEqual(defaults);
  });

  test("swaps a reversed price range", () => {
    expect(parseCatalogQuery({ min: "30", max: "10" })).toMatchObject({ minCents: 1000, maxCents: 3000 });
  });

  test("takes the first of repeated values and limits search length", () => {
    expect(parseCatalogQuery({ q: ["a", "b"] }).search).toBe("a");
    expect(parseCatalogQuery({ q: "x".repeat(500) }).search).toHaveLength(80);
  });
});

test("catalogHref and parseCatalogQuery are opposites", () => {
  const query = parseCatalogQuery({ q: "oil & clay", min: "10.50", max: "40", stock: "in", sort: "price-asc", page: "3" });
  const url = new URL(catalogHref("/shop", query), "http://localhost");
  expect(parseCatalogQuery(Object.fromEntries(url.searchParams))).toEqual(query);
  expect(catalogHref("/shop", defaults)).toBe("/shop");
});
