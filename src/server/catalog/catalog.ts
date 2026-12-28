import "server-only";
import { cache } from "react";
import { Prisma } from "@/generated/prisma/client";
import type { CatalogQuery, SortValue } from "@/lib/catalog-query";
import { toSearchText } from "@/lib/search-text";
import { db } from "@/server/db";
import type { Availability, Category, ProductDetail, ProductSummary } from "./types";

/** The only way storefront pages read the catalogue. Drafts and archived products never appear. */

const pageSize = 9;

export type ProductPage = {
  items: ProductSummary[];
  total: number;
  /** 1-based position of the first item, or 0 when there are none. */
  firstPosition: number;
  page: number;
  pageCount: number;
};

const categoryFields = { slug: true, name: true, description: true } as const;

const activeVariants = {
  where: { isActive: true },
  orderBy: [{ position: "asc" }, { id: "asc" }],
  include: { inventory: true },
} satisfies Prisma.Product$variantsArgs;

type Stock = { onHand: number; reserved: number; lowStockThreshold: number } | null;

const unitsForSale = (stock: Stock) => (stock ? stock.onHand - stock.reserved : 0);

function toAvailability(stock: Stock): Availability {
  const units = unitsForSale(stock);
  if (!stock || units <= 0) return "out_of_stock";
  return units <= stock.lowStockThreshold ? "low_stock" : "in_stock";
}

/** Loads cards for the given products, keeping the order of the ids. */
async function loadSummaries(ids: string[]): Promise<ProductSummary[]> {
  const products = await db.product.findMany({
    where: { id: { in: ids } },
    include: {
      variants: activeVariants,
      images: { orderBy: [{ position: "asc" }, { id: "asc" }], take: 1 },
    },
  });
  const byId = new Map(products.map((product) => [product.id, product]));

  return ids.flatMap((id) => {
    const product = byId.get(id);
    if (!product?.variants.length) return [];
    const prices = product.variants.map((variant) => variant.priceCents);
    const image = product.images[0];
    return {
      slug: product.slug,
      name: product.name,
      image: image ? { src: image.url, alt: image.alt } : null,
      fromPriceCents: Math.min(...prices),
      hasSeveralPrices: new Set(prices).size > 1,
      isAvailable: product.variants.some((variant) => unitsForSale(variant.inventory) > 0),
    };
  });
}

/**
 * Products on sale, with their lowest price. Written in SQL because sorting by the lowest
 * price of a product's sizes is not possible through Prisma's query builder.
 * Values in ${} are sent separately from the SQL text, so they cannot inject SQL.
 */
const productsOnSale = Prisma.sql`
  FROM "Product" p
  JOIN "Category" c ON c."id" = p."categoryId"
  JOIN LATERAL (
    SELECT min(v."priceCents") AS "fromPrice"
    FROM "ProductVariant" v
    WHERE v."productId" = p."id" AND v."isActive"
  ) prices ON prices."fromPrice" IS NOT NULL
  WHERE p."status" = 'ACTIVE'`;

function filterSql(query: CatalogQuery): Prisma.Sql {
  const conditions: Prisma.Sql[] = [];
  if (query.category) conditions.push(Prisma.sql`c."slug" = ${query.category}`);

  for (const word of toSearchText(query.search ?? "").split(/\s+/).filter(Boolean)) {
    conditions.push(Prisma.sql`strpos(p."searchText" || ' ' || c."searchText", ${word}) > 0`);
  }

  const { minCents, maxCents, inStockOnly } = query;
  if (minCents !== undefined || maxCents !== undefined || inStockOnly) {
    // One size must satisfy price and stock together, or a sold-out size could match.
    conditions.push(Prisma.sql`EXISTS (
      SELECT 1 FROM "ProductVariant" v
      LEFT JOIN "Inventory" i ON i."variantId" = v."id"
      WHERE v."productId" = p."id" AND v."isActive"
      ${minCents === undefined ? Prisma.empty : Prisma.sql`AND v."priceCents" >= ${minCents}`}
      ${maxCents === undefined ? Prisma.empty : Prisma.sql`AND v."priceCents" <= ${maxCents}`}
      ${inStockOnly ? Prisma.sql`AND i."onHand" > i."reserved"` : Prisma.empty}
    )`);
  }

  return conditions.length ? Prisma.sql`AND ${Prisma.join(conditions, " AND ")}` : Prisma.empty;
}

const sortSql: Record<SortValue, Prisma.Sql> = {
  featured: Prisma.sql`p."isFeatured" DESC,`,
  newest: Prisma.sql`p."createdAt" DESC,`,
  "price-asc": Prisma.sql`prices."fromPrice" ASC,`,
  "price-desc": Prisma.sql`prices."fromPrice" DESC,`,
  name: Prisma.empty,
};

export async function listProducts(query: CatalogQuery): Promise<ProductPage> {
  const filters = filterSql(query);
  const [count] = await db.$queryRaw<{ total: number }[]>`
    SELECT count(*)::int AS total ${productsOnSale} ${filters}`;
  const total = count?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(query.page, pageCount);
  const offset = (page - 1) * pageSize;

  // Name then id break ties, so pages never repeat or skip a product.
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT p."id" ${productsOnSale} ${filters}
    ORDER BY ${sortSql[query.sort]} lower(p."name"), p."id"
    LIMIT ${pageSize} OFFSET ${offset}`;

  return {
    items: await loadSummaries(rows.map((row) => row.id)),
    total,
    firstPosition: total ? offset + 1 : 0,
    page,
    pageCount,
  };
}

export async function listFeaturedProducts(limit = 4): Promise<ProductSummary[]> {
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT p."id" ${productsOnSale} AND p."isFeatured"
    ORDER BY p."createdAt" DESC, p."id" LIMIT ${limit}`;
  return loadSummaries(rows.map((row) => row.id));
}

/** Cached for one request, because a page and its metadata both need it. */
export const getProduct = cache(async (slug: string): Promise<ProductDetail | null> => {
  const product = await db.product.findUnique({
    where: { slug, status: "ACTIVE" },
    include: {
      category: { select: categoryFields },
      variants: activeVariants,
      images: { orderBy: [{ position: "asc" }, { id: "asc" }] },
    },
  });
  if (!product?.variants.length) return null;

  return {
    slug: product.slug,
    name: product.name,
    category: { slug: product.category.slug, name: product.category.name },
    description: product.description,
    ingredients: product.ingredients,
    directions: product.directions,
    images: product.images.map(({ url, alt }) => ({ src: url, alt })),
    variants: product.variants.map(({ id, name, priceCents, inventory }) => ({
      id,
      name,
      priceCents,
      availability: toAvailability(inventory),
    })),
  };
});

/** Same category first, then anything else. */
export async function listRelatedProducts(slug: string, limit = 4): Promise<ProductSummary[]> {
  const current = await db.product.findUnique({
    where: { slug },
    select: { id: true, categoryId: true },
  });
  if (!current) return [];
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT p."id" ${productsOnSale} AND p."id" <> ${current.id}
    ORDER BY (p."categoryId" = ${current.categoryId}) DESC, p."isFeatured" DESC, lower(p."name"), p."id"
    LIMIT ${limit}`;
  return loadSummaries(rows.map((row) => row.id));
}

export async function listCategories(): Promise<Category[]> {
  return db.category.findMany({
    select: categoryFields,
    orderBy: [{ position: "asc" }, { name: "asc" }],
  });
}

export const getCategory = cache(async (slug: string): Promise<Category | null> => {
  return db.category.findUnique({ where: { slug }, select: categoryFields });
});
