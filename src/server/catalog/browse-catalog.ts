import "server-only";
import type { Prisma, ProductStatus } from "@/generated/prisma/client";
import { toSearchText } from "@/lib/search-text";
import { requireAdmin, type Actor } from "@/server/auth/actor";
import { containing, pageOf, pagesFor } from "@/server/change";
import { db } from "@/server/db";

/** The whole catalogue for administrators: drafts, archived products and exact stock included. */

const perPage = 25;
const first = [{ position: "asc" }, { id: "asc" }] satisfies Prisma.ProductImageOrderByWithRelationInput[];

export async function listAllProducts(
  actor: Actor | null,
  { search, status, page }: { search: string; status?: ProductStatus; page: number },
) {
  requireAdmin(actor);
  const words = toSearchText(search).split(/\s+/).filter(Boolean);
  const where: Prisma.ProductWhereInput = {
    status,
    AND: words.map((word) => ({
      OR: [
        { searchText: containing(word) },
        { variants: { some: { sku: containing(word) } } },
      ],
    })),
  };
  const [products, count] = await Promise.all([
    db.product.findMany({
      where,
      include: {
        category: { select: { name: true } },
        variants: { where: { isActive: true }, include: { inventory: true }, orderBy: first },
        images: { orderBy: first, take: 1 },
      },
      orderBy: [{ searchText: "asc" }, { id: "asc" }],
      ...pageOf(page, perPage),
    }),
    db.product.count({ where }),
  ]);
  return { products, pageCount: pagesFor(count, perPage) };
}

export async function getProductForEditing(actor: Actor | null, id: string) {
  requireAdmin(actor);
  return db.product.findUnique({
    where: { id },
    include: {
      variants: { orderBy: first, include: { _count: { select: { orderItems: true } } } },
      images: { orderBy: first },
    },
  });
}

export async function listAllCategories(actor: Actor | null) {
  requireAdmin(actor);
  return db.category.findMany({
    include: { _count: { select: { products: true } } },
    orderBy: [{ position: "asc" }, { name: "asc" }],
  });
}

export async function getCategoryForEditing(actor: Actor | null, id: string) {
  requireAdmin(actor);
  return db.category.findUnique({ where: { id }, include: { _count: { select: { products: true } } } });
}

const isLow = ({ onHand, reserved, lowStockThreshold }: { onHand: number; reserved: number; lowStockThreshold: number }) =>
  onHand - reserved <= lowStockThreshold;

/** Every size that is not archived, lowest stock first. */
export async function listStock(actor: Actor | null, onlyLow = false) {
  requireAdmin(actor);
  const variants = await db.productVariant.findMany({
    where: { isActive: true, product: { status: { not: "ARCHIVED" } }, inventory: { isNot: null } },
    select: { id: true, name: true, sku: true, product: { select: { name: true, status: true } }, inventory: true },
  });
  return variants
    .flatMap(({ inventory, ...variant }) =>
      inventory
        ? [{ ...variant, ...inventory, forSale: inventory.onHand - inventory.reserved, isLow: isLow(inventory) }]
        : [],
    )
    .filter((row) => !onlyLow || row.isLow)
    .sort((a, b) => a.forSale - b.forSale || a.product.name.localeCompare(b.product.name));
}

export async function getStockHistory(actor: Actor | null, variantId: string) {
  requireAdmin(actor);
  return db.productVariant.findUnique({
    where: { id: variantId },
    include: {
      product: { select: { id: true, name: true } },
      inventory: true,
      movements: {
        include: { actor: { select: { name: true } }, order: { select: { number: true } } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 100,
      },
    },
  });
}
