import "server-only";
import type { Inventory, Prisma } from "@/generated/prisma/client";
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
 * Every query is limited to the cart's owner, so nobody can reach another cart.
 */

/** A signed-in customer, or a guest known by the hash of their cookie. */
export type CartOwner = { userId: string } | { tokenHash: string };

/** For guests. An account's cart is kept until it is emptied. */
export const cartLifetimeDays = 30;

export type CartLine = {
  variantId: string;
  slug: string;
  sku: string;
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

const live = (owner: CartOwner) => ({
  ...owner,
  OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
});

const newExpiry = (owner: CartOwner) =>
  "userId" in owner ? null : new Date(Date.now() + cartLifetimeDays * 24 * 60 * 60 * 1000);

/** Payments this visitor started. */
export const startedBy = (owner: CartOwner) =>
  "userId" in owner ? { userId: owner.userId } : { guestTokenHash: owner.tokenHash };

/** Units held for this visitor's own unfinished payment, which they can still buy. */
const ownHolds = (owner: CartOwner) => ({
  where: { status: "ACTIVE" as const, checkoutAttempt: startedBy(owner) },
  select: { quantity: true },
});

type Stocked = { inventory: Inventory | null; reservations: { quantity: number }[] };
const unitsFor = ({ inventory, reservations }: Stocked) =>
  unitsForSale(inventory) + reservations.reduce((sum, { quantity }) => sum + quantity, 0);

const onSale = { isActive: true, product: { status: "ACTIVE" } } satisfies Prisma.ProductVariantWhereInput;

export async function getCart(owner: CartOwner | null): Promise<CartView> {
  if (!owner) return emptyCart;
  const cart = await db.cart.findFirst({
    where: live(owner),
    include: {
      coupon: true,
      items: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        include: {
          variant: {
            include: {
              inventory: true,
              reservations: ownHolds(owner),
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
    const units = isOnSale ? unitsFor(variant) : 0;
    const image = product.images[0];
    return {
      variantId: variant.id,
      slug: product.slug,
      sku: variant.sku,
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

export async function countCartItems(owner: CartOwner): Promise<number> {
  const { _sum } = await db.cartItem.aggregate({ where: { cart: live(owner) }, _sum: { quantity: true } });
  return _sum.quantity ?? 0;
}

/** Refuses a quantity above the stock or the per-item limit. */
async function requireStock(tx: Prisma.TransactionClient, owner: CartOwner, variantId: string, quantity: number) {
  const variant = await tx.productVariant.findFirst({
    where: { id: variantId, ...onSale },
    include: { inventory: true, reservations: ownHolds(owner) },
  });
  if (!variant) throw new AppError("NOT_FOUND", "This product is no longer available.");
  const units = unitsFor(variant);
  if (units === 0) throw new AppError("CONFLICT", "This is out of stock.");
  if (quantity > units) {
    throw new AppError("CONFLICT", `Only ${units} left, so your cart can’t hold ${quantity}.`);
  }
  if (quantity > maxQuantityPerItem) {
    throw new AppError("CONFLICT", `You can order up to ${maxQuantityPerItem} of each item.`);
  }
}

/** Adds to whatever quantity is already in the cart, creating the cart if needed. */
export async function addToCart(owner: CartOwner, variantId: string, quantity: number): Promise<void> {
  await db.$transaction(async (tx) => {
    // Checked first so an unknown id gets a clear message, and again below with the full quantity.
    await requireStock(tx, owner, variantId, quantity);

    await tx.cart.deleteMany({ where: { ...owner, expiresAt: { lte: new Date() } } });
    const { id: cartId } = await tx.cart.upsert({
      where: owner,
      update: { expiresAt: newExpiry(owner) },
      create: { ...owner, expiresAt: newExpiry(owner) },
    });
    // The database adds the numbers, so two quick clicks both count.
    const item = await tx.cartItem.upsert({
      where: { cartId_variantId: { cartId, variantId } },
      update: { quantity: { increment: quantity } },
      create: { cartId, variantId, quantity },
    });
    await requireStock(tx, owner, variantId, item.quantity);
    if ((await tx.cartItem.count({ where: { cartId } })) > maxItemsPerCart) {
      throw new AppError("CONFLICT", `A cart can hold up to ${maxItemsPerCart} different items.`);
    }
  });
}

export async function setCartQuantity(owner: CartOwner, variantId: string, quantity: number): Promise<void> {
  await db.$transaction(async (tx) => {
    await requireStock(tx, owner, variantId, quantity);
    const { count } = await tx.cartItem.updateMany({
      where: { variantId, cart: live(owner) },
      data: { quantity },
    });
    if (!count) throw new AppError("NOT_FOUND", "That item is no longer in your cart.");
  });
}

/** Removing something already gone is not an error: the result is what the shopper wanted. */
export async function removeFromCart(owner: CartOwner, variantId: string): Promise<void> {
  await db.cartItem.deleteMany({ where: { variantId, cart: live(owner) } });
}

export async function applyCoupon(owner: CartOwner, code: string): Promise<void> {
  const [cart, coupon] = await Promise.all([
    getCart(owner),
    db.coupon.findUnique({ where: { code: code.trim().toUpperCase() } }),
  ]);
  if (!cart.lines.length) throw new AppError("CONFLICT", "Add something to your cart first.");
  const problem = coupon ? couponProblem(coupon, cart.subtotalCents, new Date()) : "This code isn’t valid.";
  if (!coupon || problem) throw new AppError("CONFLICT", problem ?? "This code isn’t valid.");
  await db.cart.updateMany({ where: live(owner), data: { couponId: coupon.id } });
}

export async function removeCoupon(owner: CartOwner): Promise<void> {
  await db.cart.updateMany({ where: live(owner), data: { couponId: null } });
}

/**
 * Moves a guest's cart into their account at sign-in. When both hold the same item the larger
 * quantity wins: adding them up would surprise someone who had picked it twice.
 */
export async function moveGuestCart(tokenHash: string, userId: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const guest = await tx.cart.findFirst({ where: live({ tokenHash }), include: { items: true } });
    if (!guest) return;
    // Signing in twice at once must not move the same cart twice.
    const { count } = await tx.cart.deleteMany({ where: { id: guest.id } });
    if (!count) return;

    const cart = await tx.cart.upsert({ where: { userId }, update: {}, create: { userId }, include: { items: true } });
    if (!cart.couponId && guest.couponId) {
      await tx.cart.update({ where: { id: cart.id }, data: { couponId: guest.couponId } });
    }
    for (const { variantId, quantity, createdAt } of guest.items) {
      const existing = cart.items.find((item) => item.variantId === variantId);
      await tx.cartItem.upsert({
        where: { cartId_variantId: { cartId: cart.id, variantId } },
        update: { quantity: Math.max(quantity, existing?.quantity ?? 0) },
        create: { cartId: cart.id, variantId, quantity, createdAt },
      });
    }
  });
}
