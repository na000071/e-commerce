import "server-only";
import type { CatalogQuery, SortValue } from "@/lib/catalog-query";
import { sampleCategories, sampleProducts, type ProductRecord } from "./sample-data";
import type {
  Availability,
  Category,
  ProductDetail,
  ProductImage,
  ProductSummary,
} from "./types";

/**
 * The only way pages read the catalogue. Functions are async because Milestone 4
 * replaces the sample data with PostgreSQL without changing their signatures.
 */

const pageSize = 9;
const lowStockThreshold = 5;

export type ProductPage = {
  items: ProductSummary[];
  total: number;
  /** 1-based position of the first item, or 0 when there are none. */
  firstPosition: number;
  page: number;
  pageCount: number;
};

function toAvailability(stock: number): Availability {
  if (stock <= 0) return "out_of_stock";
  return stock <= lowStockThreshold ? "low_stock" : "in_stock";
}

function lowestPrice(product: ProductRecord): number {
  return Math.min(...product.variants.map((variant) => variant.priceCents));
}

function isAvailable(product: ProductRecord): boolean {
  return product.variants.some((variant) => variant.stock > 0);
}

function placeholderImages(product: ProductRecord): [ProductImage, ...ProductImage[]] {
  const { shape, name } = product;
  return [
    { kind: "placeholder", shape, alt: `Placeholder drawing for ${name}` },
    { kind: "placeholder", shape, closeUp: true, alt: `Placeholder close-up for ${name}` },
  ];
}

function toSummary(product: ProductRecord): ProductSummary {
  return {
    slug: product.slug,
    name: product.name,
    image: placeholderImages(product)[0],
    fromPriceCents: lowestPrice(product),
    hasSeveralPrices: new Set(product.variants.map((variant) => variant.priceCents)).size > 1,
    isAvailable: isAvailable(product),
  };
}

/** Lower case without accents, so "ghassoul" and "Ghassoûl" match. */
function normalize(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function matches(product: ProductRecord, query: CatalogQuery): boolean {
  if (query.category && product.categorySlug !== query.category) return false;

  if (query.search) {
    const category = sampleCategories.find(({ slug }) => slug === product.categorySlug);
    const text = normalize(`${product.name} ${category?.name ?? ""}`);
    if (!normalize(query.search).split(/\s+/).every((word) => text.includes(word))) return false;
  }

  // One size must satisfy price and stock together, or a sold-out size could match.
  return product.variants.some(
    (variant) =>
      (!query.inStockOnly || variant.stock > 0) &&
      variant.priceCents >= (query.minCents ?? 0) &&
      variant.priceCents <= (query.maxCents ?? Infinity),
  );
}

const comparators: Record<SortValue, (a: ProductRecord, b: ProductRecord) => number> = {
  featured: (a, b) => Number(b.isFeatured) - Number(a.isFeatured),
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  "price-asc": (a, b) => lowestPrice(a) - lowestPrice(b),
  "price-desc": (a, b) => lowestPrice(b) - lowestPrice(a),
  name: () => 0,
};

export async function listProducts(query: CatalogQuery): Promise<ProductPage> {
  const found = sampleProducts
    .filter((product) => matches(product, query))
    // Name breaks ties so pages never repeat or skip a product.
    .sort((a, b) => comparators[query.sort](a, b) || a.name.localeCompare(b.name));

  const pageCount = Math.max(1, Math.ceil(found.length / pageSize));
  const page = Math.min(query.page, pageCount);
  const start = (page - 1) * pageSize;

  return {
    items: found.slice(start, start + pageSize).map(toSummary),
    total: found.length,
    firstPosition: found.length ? start + 1 : 0,
    page,
    pageCount,
  };
}

export async function listFeaturedProducts(limit = 4): Promise<ProductSummary[]> {
  return sampleProducts.filter((product) => product.isFeatured).slice(0, limit).map(toSummary);
}

export async function listProductSlugs(): Promise<string[]> {
  return sampleProducts.map((product) => product.slug);
}

export async function getProduct(slug: string): Promise<ProductDetail | null> {
  const product = sampleProducts.find((candidate) => candidate.slug === slug);
  const category = sampleCategories.find((candidate) => candidate.slug === product?.categorySlug);
  if (!product || !category) return null;

  return {
    slug: product.slug,
    name: product.name,
    category: { slug: category.slug, name: category.name },
    description: "[PLACEHOLDER] Product description to be supplied.",
    ingredients: "[PLACEHOLDER] Full ingredient list to be supplied from the product label.",
    directions: "[PLACEHOLDER] Directions and warnings to be supplied from the product label.",
    images: placeholderImages(product),
    variants: product.variants.map(({ id, name, priceCents, stock }) => ({
      id,
      name,
      priceCents,
      availability: toAvailability(stock),
    })),
  };
}

/** Same category first, then anything else. */
export async function listRelatedProducts(slug: string, limit = 4): Promise<ProductSummary[]> {
  const current = sampleProducts.find((product) => product.slug === slug);
  if (!current) return [];
  const isRelated = (product: ProductRecord) => product.categorySlug === current.categorySlug;
  return sampleProducts
    .filter((product) => product !== current)
    .sort((a, b) => Number(isRelated(b)) - Number(isRelated(a)))
    .slice(0, limit)
    .map(toSummary);
}

export async function listCategories(): Promise<Category[]> {
  return sampleCategories;
}

export async function getCategory(slug: string): Promise<Category | null> {
  return sampleCategories.find((category) => category.slug === slug) ?? null;
}
