import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { parseCatalogQuery, type RawSearchParams } from "@/lib/catalog-query";
import { db } from "@/server/db";
import { seedSampleCatalog } from "../../../prisma/sample-catalog";
import { eraseEverything } from "../../../tests/support/database";
import {
  getProduct,
  listCategories,
  listFeaturedProducts,
  listProducts,
  listRelatedProducts,
} from "./catalog";

beforeAll(async () => {
  await eraseEverything(db);
  await seedSampleCatalog(db);
});
afterAll(() => db.$disconnect());

const find = (params: RawSearchParams) => listProducts(parseCatalogQuery(params));
const slugs = (page: Awaited<ReturnType<typeof find>>) => page.items.map((item) => item.slug);

describe("listProducts", () => {
  test("pages cover every product exactly once", async () => {
    const [first, second] = [await find({}), await find({ page: "2" })];
    expect(first.pageCount).toBe(2);
    const all = await db.product.findMany({ select: { slug: true } });
    expect([...slugs(first), ...slugs(second)].sort()).toEqual(all.map(({ slug }) => slug).sort());
    expect(second.firstPosition).toBe(first.items.length + 1);
  });

  test("a page past the end shows the last page", async () => {
    expect((await find({ page: "99" })).page).toBe(2);
  });

  test("search ignores case, accents and word order", async () => {
    expect(slugs(await find({ q: "SOAP moroccan" }))).toEqual(["black-soap"]);
    expect(slugs(await find({ q: "ghassoûl" }))).toEqual(["ghassoul-clay"]);
  });

  test("search treats symbols as plain text", async () => {
    for (const q of ["%", "_", "\\", "' OR 1=1 --", '"; DROP TABLE "Product"; --']) {
      expect((await find({ q })).total, q).toBe(0);
    }
    expect((await find({})).total).toBe(12);
  });

  test("search also covers the category name", async () => {
    expect(slugs(await find({ q: "powders" }))).toEqual(["beauty-powder", "henna-paste"]);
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

test("the homepage lists come back in order", async () => {
  expect((await listCategories()).map((category) => category.slug)).toEqual([
    "hammam-bath",
    "body-care",
    "henna-and-powders",
  ]);
  expect(await listFeaturedProducts()).toHaveLength(4);
});

test("drafts, archived products and retired sizes are never shown", async () => {
  await db.product.update({ where: { slug: "beauty-powder" }, data: { status: "DRAFT" } });
  await db.product.update({ where: { slug: "henna-paste" }, data: { status: "ARCHIVED" } });
  await db.productVariant.updateMany({ where: { product: { slug: "body-oil-two" } }, data: { isActive: false } });

  expect((await find({ category: "henna-and-powders" })).total).toBe(0);
  for (const slug of ["beauty-powder", "henna-paste", "body-oil-two"]) {
    expect(await getProduct(slug), slug).toBeNull();
    expect((await find({ q: slug.replaceAll("-", " ") })).total, slug).toBe(0);
  }
});

test("units reserved by other shoppers are not offered for sale", async () => {
  const variant = await db.productVariant.findFirstOrThrow({ where: { product: { slug: "body-scrub-two" } } });
  await db.inventory.update({ where: { variantId: variant.id }, data: { reserved: 3 } });
  expect((await getProduct("body-scrub-two"))?.variants[0]?.availability).toBe("out_of_stock");
  expect((await find({ q: "scrub two", stock: "in" })).total).toBe(0);
});
