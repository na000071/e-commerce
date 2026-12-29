import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { maxItemsPerCart, maxQuantityPerItem } from "@/lib/cart-limits";
import { unitsForSale } from "@/server/catalog/stock";
import type { ProductImage } from "@/server/catalog/types";
import { db } from "@/server/db";
import { AppError } from "@/server/errors";
import { couponProblem, discountCents } from "./discounts";

/**
 * Carts hold only sizes, quantities and a discount code. Prices and stock are read fresh every
 * time, so a cart can never carry an old or altered price.
 *
 * `key` is the hashed cookie. Every query is limited to it, so nobody can reach another cart.
 */

export const cartLifetimeDays = 30;

export type CartLine = {
  variantId: string;
  slug: string;
  productName: string;
  /** Null when the product comes in only one size. */
  variantName: string | null;
  image: ProductImage | null;
  unitPriceCents: number;
  quantity: number;
  totalCents: number;
  /** Not for sale any more, or sold out. Left out of the totals. */
  isUnavailable: boolean;
  problem: string | null;
};

export type CartView = {
  lines: CartLine[];
  itemCount: number;
  subtotalCents: number;
  discountCents: number;
  coupon: { code: string; problem: string | null } | null;
  /** True when every line can be bought exactly as shown. */
  isReady: boolean;
};

const emptyCart: CartView = {
  lines: [],
  itemCount: 0,
  subtotalCents: 0,
  discountCents: 0,
  coupon: null,
  isReady: false,
};

const live = (key: string) => ({
  tokenHash: key,
  OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
});

const newExpiry = () => new Date(Date.now() + cartLifetimeDays * 24 * 60 * 60 * 1000);

const onSale = { isActive: true, product: { status: "ACTIVE" } } satisfies Prisma.ProductVariantWhereInput;

export async function getCart(key: string | null): Promise<CartView> {
  if (!key) return emptyCart;
  const cart = await db.cart.findFirst({
    where: live(key),
    include: {
      coupon: true,
      items: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        include: {
          variant: {
            include: {
              inventory: true,
              product: {
                include: {
                  images: { orderBy: [{ position: "asc" }, { id: "asc" }], take: 1 },
                  _count: { select: { variants: { where: { isActive: true } } } },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!cart) return emptyCart;

  const lines = cart.items.map(({ variant, quantity }): CartLine => {
    const { product } = variant;
    const isOnSale = variant.isActive && product.status === "ACTIVE";
    const units = isOnSale ? unitsForSale(variant.inventory) : 0;
    const image = product.images[0];
    return {
      variantId: variant.id,
      slug: product.slug,
      productName: product.name,
      variantName: product._count.variants > 1 ? variant.name : null,
      image: image ? { src: image.url, alt: image.alt } : null,
      unitPriceCents: variant.priceCents,
      quantity,
      totalCents: variant.priceCents * quantity,
      isUnavailable: units === 0,
      problem:
        units === 0
          ? "This is no longer available. Please remove it to continue."
          : quantity > units
            ? `Only ${units} left. Please lower the quantity.`
            : null,
    };
  });

  const buyable = lines.filter((line) => !line.isUnavailable);
  const subtotalCents = buyable.reduce((sum, line) => sum + line.totalCents, 0);
  const problem = cart.coupon && couponProblem(cart.coupon, subtotalCents, new Date());

  return {
    lines,
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
    subtotalCents,
    discountCents: cart.coupon && !problem ? discountCents(cart.coupon, subtotalCents) : 0,
    coupon: cart.coupon && { code: cart.coupon.code, problem },
    isReady: lines.length > 0 && lines.every((line) => !line.problem),
  };
}

export async function countCartItems(key: string): Promise<number> {
  const { _sum } = await db.cartItem.aggregate({ where: { cart: live(key) }, _sum: { quantity: true } });
  return _sum.quantity ?? 0;
}

/** Refuses a quantity above the stock or the per-item limit. */
async function requireStock(tx: Prisma.TransactionClient, variantId: string, quantity: number) {
  const variant = await tx.productVariant.findFirst({
    where: { id: variantId, ...onSale },
    include: { inventory: true },
  });
  if (!variant) throw new AppError("NOT_FOUND", "This product is no longer available.");
  const units = unitsForSale(variant.inventory);
  if (units === 0) throw new AppError("CONFLICT", "This is out of stock.");
  if (quantity > units) {
    throw new AppError("CONFLICT", `Only ${units} left, so your cart can’t hold ${quantity}.`);
  }
  if (quantity > maxQuantityPerItem) {
    throw new AppError("CONFLICT", `You can order up to ${maxQuantityPerItem} of each item.`);
  }
}

/** Adds to whatever quantity is already in the cart, creating the cart if needed. */
export async function addToCart(key: string, variantId: string, quantity: number): Promise<void> {
  await db.$transaction(async (tx) => {
    // Checked first so an unknown id gets a clear message, and again below with the full quantity.
    await requireStock(tx, variantId, quantity);

    await tx.cart.deleteMany({ where: { tokenHash: key, expiresAt: { lte: new Date() } } });
    const { id: cartId } = await tx.cart.upsert({
      where: { tokenHash: key },
      update: { expiresAt: newExpiry() },
      create: { tokenHash: key, expiresAt: newExpiry() },
    });
    // The database adds the numbers, so two quick clicks both count.
    const item = await tx.cartItem.upsert({
      where: { cartId_variantId: { cartId, variantId } },
      update: { quantity: { increment: quantity } },
      create: { cartId, variantId, quantity },
    });
    await requireStock(tx, variantId, item.quantity);
    if ((await tx.cartItem.count({ where: { cartId } })) > maxItemsPerCart) {
      throw new AppError("CONFLICT", `A cart can hold up to ${maxItemsPerCart} different items.`);
    }
  });
}

export async function setCartQuantity(key: string, variantId: string, quantity: number): Promise<void> {
  await db.$transaction(async (tx) => {
    await requireStock(tx, variantId, quantity);
    const { count } = await tx.cartItem.updateMany({
      where: { variantId, cart: live(key) },
      data: { quantity },
    });
    if (!count) throw new AppError("NOT_FOUND", "That item is no longer in your cart.");
  });
}

/** Removing something already gone is not an error: the result is what the shopper wanted. */
export async function removeFromCart(key: string, variantId: string): Promise<void> {
  await db.cartItem.deleteMany({ where: { variantId, cart: live(key) } });
}

export async function applyCoupon(key: string, code: string): Promise<void> {
  const [cart, coupon] = await Promise.all([
    getCart(key),
    db.coupon.findUnique({ where: { code: code.trim().toUpperCase() } }),
  ]);
  if (!cart.lines.length) throw new AppError("CONFLICT", "Add something to your cart first.");
  const problem = coupon ? couponProblem(coupon, cart.subtotalCents, new Date()) : "This code isn’t valid.";
  if (!coupon || problem) throw new AppError("CONFLICT", problem ?? "This code isn’t valid.");
  await db.cart.updateMany({ where: live(key), data: { couponId: coupon.id } });
}

export async function removeCoupon(key: string): Promise<void> {
  await db.cart.updateMany({ where: live(key), data: { couponId: null } });
}
