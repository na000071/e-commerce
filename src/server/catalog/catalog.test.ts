import { describe, expect, test } from "vitest";
import { parseCatalogQuery, type RawSearchParams } from "@/lib/catalog-query";
import { getProduct, listProducts, listProductSlugs, listRelatedProducts } from "./catalog";

const find = (params: RawSearchParams) => listProducts(parseCatalogQuery(params));
const slugs = (page: Awaited<ReturnType<typeof find>>) => page.items.map((item) => item.slug);

describe("listProducts", () => {
  test("pages cover every product exactly once", async () => {
    const [first, second] = [await find({}), await find({ page: "2" })];
    expect(first.pageCount).toBe(2);
    expect([...slugs(first), ...slugs(second)].sort()).toEqual((await listProductSlugs()).sort());
    expect(second.firstPosition).toBe(first.items.length + 1);
  });

  test("a page past the end shows the last page", async () => {
    expect((await find({ page: "99" })).page).toBe(2);
  });

  test("search ignores case, accents and word order", async () => {
    expect(slugs(await find({ q: "SOAP moroccan" }))).toEqual(["black-soap"]);
    expect(slugs(await find({ q: "ghassoûl" }))).toEqual(["ghassoul-clay"]);
  });

  test("filters by category", async () => {
    expect(slugs(await find({ category: "henna-and-powders", sort: "name" }))).toEqual(["beauty-powder", "henna-paste"]);
    expect((await find({ category: "unknown" })).total).toBe(0);
  });

  test("a sold-out size cannot satisfy a price filter when only stock is wanted", async () => {
    // Ghassoul clay: Small is $18 and in stock, Large is $30 and sold out.
    expect(slugs(await find({ q: "ghassoul", min: "25" }))).toEqual(["ghassoul-clay"]);
    expect(slugs(await find({ q: "ghassoul", min: "25", stock: "in" }))).toEqual([]);
    expect(slugs(await find({ q: "ghassoul", max: "20", stock: "in" }))).toEqual(["ghassoul-clay"]);
  });

  test("sorts by price both ways", async () => {
    const up = (await find({ sort: "price-asc" })).items.map((item) => item.fromPriceCents);
    const down = (await find({ sort: "price-desc" })).items.map((item) => item.fromPriceCents);
    expect(up).toEqual([...up].sort((a, b) => a - b));
    expect(down).toEqual([...down].sort((a, b) => b - a));
  });

  test("reports no results clearly", async () => {
    expect(await find({ q: "zzz" })).toEqual({ items: [], total: 0, firstPosition: 0, page: 1, pageCount: 1 });
  });
});

describe("getProduct", () => {
  test("never exposes exact stock counts", async () => {
    const product = await getProduct("body-oil-one");
    expect(product?.variants.map((variant) => variant.availability)).toEqual(["in_stock", "low_stock"]);
    expect(JSON.stringify(product)).not.toContain('"stock"');
  });

  test("returns null for an unknown product", async () => {
    expect(await getProduct("nope")).toBeNull();
  });
});

test("related products exclude the current one and start with its category", async () => {
  const related = (await listRelatedProducts("henna-paste")).map((item) => item.slug);
  expect(related).toHaveLength(4);
  expect(related[0]).toBe("beauty-powder");
  expect(related).not.toContain("henna-paste");
});
