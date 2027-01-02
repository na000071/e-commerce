import "server-only";
import type Stripe from "stripe";
import type { CheckoutStatus, Prisma } from "@/generated/prisma/client";
import type { CheckoutInput } from "@/lib/checkout-input";
import { getCart, startedBy, type CartOwner } from "@/server/cart/cart";
import { couponProblem } from "@/server/cart/discounts";
import { db } from "@/server/db";
import { sendOrderEmails } from "@/server/email/order-emails";
import { AppError } from "@/server/errors";
import { quoteShipping } from "@/server/shipping/shipping";
import { createPaymentPage } from "./payment-page";
import { snapshotSchema, type Snapshot } from "./snapshot";
import { stripe } from "./stripe";
import { reportError } from "@/server/report-error";

/**
 * From cart to paid order:
 *
 * 1. startCheckout works everything out again, holds the stock and opens Stripe's payment page.
 * 2. Stripe tells the webhook what happened, which calls syncCheckout.
 * 3. A payment becomes an order, and an abandoned or cancelled one releases its stock.
 *
 * Rows are always locked in the same order (attempt, cart, discount, stock), so two requests can
 * never block each other for good.
 */

type Tx = Prisma.TransactionClient;
type Attempt = { id: string; stripeSessionId: string | null };

/** Stripe needs at least 30 minutes. The extra one covers the time it takes to open the page. */
const holdMinutes = 31;

const resultPath = (attemptId: string) => `/checkout/complete?checkout=${attemptId}`;

/** Returns where to send the customer next: Stripe, or the result if they have just paid. */
export async function startCheckout(owner: CartOwner, email: string, input: CheckoutInput): Promise<string> {
  const paid = await cancelOpenCheckouts(owner);
  if (paid) return resultPath(paid);

  const cart = await getCart(owner);
  if (!cart.isReady) throw new AppError("CONFLICT", "Something in your cart has changed. Please check your cart.");
  if (cart.coupon?.problem) throw new AppError("CONFLICT", `${cart.coupon.problem} Please check your cart.`);
  const orderCents = cart.subtotalCents - cart.discountCents;
  if (orderCents !== input.seenCents) {
    throw new AppError("CONFLICT", "The price of your order has changed. Please check the new total, then continue.");
  }
  const delivery = (await quoteShipping("CA", input.region, orderCents)).find(({ id }) => id === input.shippingRateId);
  if (!delivery) {
    throw new AppError("INVALID", "Some details need correcting.", {
      shippingRateId: "Choose a delivery method for this province or territory.",
    });
  }

  const { fullName, line1, line2, city, region, postalCode, phone } = input;
  const snapshot: Snapshot = {
    lines: cart.lines.map(({ variantId, sku, productName, variantName, unitPriceCents, quantity }) => ({
      variantId,
      sku,
      productName,
      variantName: variantName ?? "",
      unitPriceCents,
      quantity,
    })),
    address: { fullName, line1, line2, city, region, postalCode, phone },
    shippingMethod: delivery.name,
    couponCode: cart.discountCents > 0 ? (cart.coupon?.code ?? null) : null,
  };

  const attempt = await db.$transaction(async (tx) => {
    await lockCart(tx, owner);
    if (await tx.checkoutAttempt.count({ where: { ...startedBy(owner), status: "OPEN" } })) {
      throw new AppError("CONFLICT", "Your payment page is already opening. Please wait a moment.");
    }
    const couponId = snapshot.couponCode
      ? await requireCoupon(tx, snapshot.couponCode, cart.subtotalCents, owner, email)
      : null;
    const expiresAt = new Date(Date.now() + holdMinutes * 60 * 1000);
    await holdStock(tx, snapshot);
    return tx.checkoutAttempt.create({
      data: {
        ...startedBy(owner),
        email,
        subtotalCents: cart.subtotalCents,
        discountCents: cart.discountCents,
        shippingCents: delivery.priceCents,
        couponId,
        snapshot,
        expiresAt,
        reservations: {
          create: snapshot.lines.map(({ variantId, quantity }) => ({ variantId, quantity, expiresAt })),
        },
      },
    });
  });

  let session: Stripe.Checkout.Session;
  try {
    session = await createPaymentPage(attempt, snapshot);
    if (!session.url) throw new Error("Stripe returned no payment page.");
  } catch (error) {
    await release(attempt.id, "CANCELLED");
    throw error;
  }
  const { count } = await db.checkoutAttempt.updateMany({
    where: { id: attempt.id, status: "OPEN" },
    data: { stripeSessionId: session.id },
  });
  if (!count) {
    // Cancelled from another tab while the page was opening, so its stock is no longer held.
    await stripe().checkout.sessions.expire(session.id);
    throw new AppError("CONFLICT", "This checkout was restarted in another tab. Please continue there.");
  }
  return session.url;
}

/** Closes this visitor's unfinished payments. Returns the attempt's id if one turns out to be paid. */
export async function cancelOpenCheckouts(owner: CartOwner): Promise<string | null> {
  const attempts = await db.checkoutAttempt.findMany({ where: { ...startedBy(owner), status: "OPEN" } });
  let paid: string | null = null;
  for (const attempt of attempts) {
    if ((await close(attempt, "CANCELLED")) === "COMPLETED") paid = attempt.id;
  }
  return paid;
}

/** For the clean-up job, in case a message from Stripe never arrived. Returns how many were settled. */
export async function settleExpiredCheckouts(): Promise<number> {
  const attempts = await db.checkoutAttempt.findMany({
    where: { status: "OPEN", expiresAt: { lt: new Date() } },
    orderBy: { expiresAt: "asc" },
    take: 100,
  });
  let settled = 0;
  for (const attempt of attempts) {
    try {
      await close(attempt, "EXPIRED");
      settled++;
    } catch (error) {
      // One problem must not keep everyone else's stock on hold.
      reportError(`Could not settle checkout ${attempt.id}`, error);
    }
  }
  return settled;
}

/** Stock is released only once Stripe agrees that the page can no longer be paid. */
async function close(attempt: Attempt, status: "CANCELLED" | "EXPIRED"): Promise<CheckoutStatus | null> {
  if (attempt.stripeSessionId) {
    try {
      await stripe().checkout.sessions.expire(attempt.stripeSessionId);
    } catch {
      // Stripe refuses when the page was already paid or has expired. Find out which.
      return syncCheckout(attempt.stripeSessionId);
    }
  }
  await release(attempt.id, status);
  return status;
}

/**
 * Asks Stripe for the current state of a payment page and records it. Safe to repeat, and to run
 * twice at once. Returns null for pages this shop did not open.
 */
export async function syncCheckout(stripeSessionId: string): Promise<CheckoutStatus | null> {
  const attempt = await db.checkoutAttempt.findUnique({ where: { stripeSessionId } });
  if (!attempt || attempt.status === "COMPLETED") return attempt?.status ?? null;

  const session = await stripe().checkout.sessions.retrieve(stripeSessionId);
  if (session.status === "expired") {
    await release(attempt.id, "EXPIRED");
    return "EXPIRED";
  }
  if (session.status === "complete" && session.payment_status !== "unpaid") {
    await complete(attempt.id, session);
    return "COMPLETED";
  }
  return attempt.status;
}

async function complete(attemptId: string, session: Stripe.Checkout.Session): Promise<void> {
  const orderId = await db.$transaction(async (tx) => {
    const attempt = await lockAttempt(tx, attemptId);
    if (attempt.status === "COMPLETED") return null;
    // Must never happen, because stock is released only after Stripe closes the page. The error makes
    // Stripe keep retrying and warn the shop, instead of hiding a payment without an order.
    if (attempt.status !== "OPEN") throw new Error(`Checkout ${attemptId} was paid after it was closed.`);

    const taxCents = session.total_details?.amount_tax ?? 0;
    const totalCents = attempt.subtotalCents - attempt.discountCents + attempt.shippingCents + taxCents;
    if (session.amount_total !== totalCents || session.currency !== attempt.currency.toLowerCase()) {
      throw new Error(`Checkout ${attemptId} was paid with a different amount than it was opened with.`);
    }
    if (session.automatic_tax.status !== "complete") {
      reportError(`Stripe could not work out tax for checkout ${attemptId}.`);
    }

    const { lines, address, shippingMethod, couponCode } = snapshotSchema.parse(attempt.snapshot);
    const paymentIntent = session.payment_intent;
    const order = await tx.order.create({
      data: {
        checkoutAttemptId: attemptId,
        userId: attempt.userId,
        email: attempt.email,
        currency: attempt.currency,
        subtotalCents: attempt.subtotalCents,
        discountCents: attempt.discountCents,
        shippingCents: attempt.shippingCents,
        taxCents,
        totalCents,
        couponCode,
        shippingMethod,
        shipFullName: address.fullName,
        shipLine1: address.line1,
        shipLine2: address.line2,
        shipCity: address.city,
        shipRegion: address.region,
        shipPostalCode: address.postalCode,
        shipCountryCode: "CA",
        shipPhone: address.phone,
        items: { create: lines.map((line) => ({ ...line, totalCents: line.unitPriceCents * line.quantity })) },
        // An order that costs nothing has no payment.
        payments: paymentIntent
          ? {
              create: {
                stripePaymentIntentId: typeof paymentIntent === "string" ? paymentIntent : paymentIntent.id,
                amountCents: totalCents,
                currency: attempt.currency,
              },
            }
          : undefined,
      },
    });

    await emptyCart(tx, attempt, lines);
    if (attempt.couponId && attempt.discountCents > 0) {
      await tx.coupon.update({ where: { id: attempt.couponId }, data: { redemptionCount: { increment: 1 } } });
      await tx.couponRedemption.create({
        data: {
          couponId: attempt.couponId,
          orderId: order.id,
          userId: attempt.userId,
          email: attempt.email,
          amountCents: attempt.discountCents,
        },
      });
    }
    await settleStock(tx, attemptId, "COMMITTED");
    await tx.inventoryMovement.createMany({
      data: lines.map(({ variantId, quantity }) => ({
        variantId,
        delta: -quantity,
        reason: "SALE" as const,
        orderId: order.id,
      })),
    });
    await tx.checkoutAttempt.update({ where: { id: attemptId }, data: { status: "COMPLETED" } });
    return order.id;
  });
  if (orderId) await sendOrderEmails(orderId);
}

/** Does nothing when the attempt is already finished, so it is safe to repeat. */
async function release(attemptId: string, status: "CANCELLED" | "EXPIRED"): Promise<void> {
  await db.$transaction(async (tx) => {
    if ((await lockAttempt(tx, attemptId)).status !== "OPEN") return;
    await settleStock(tx, attemptId, "RELEASED");
    await tx.checkoutAttempt.update({ where: { id: attemptId }, data: { status } });
  });
}

async function lockAttempt(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT 1 FROM "CheckoutAttempt" WHERE "id" = ${id} FOR UPDATE`;
  return tx.checkoutAttempt.findUniqueOrThrow({ where: { id } });
}

/** One checkout at a time per cart, so a double click cannot hold the stock twice. */
async function lockCart(tx: Tx, owner: CartOwner): Promise<void> {
  if ("userId" in owner) await tx.$queryRaw`SELECT 1 FROM "Cart" WHERE "userId" = ${owner.userId} FOR UPDATE`;
  else await tx.$queryRaw`SELECT 1 FROM "Cart" WHERE "tokenHash" = ${owner.tokenHash} FOR UPDATE`;
}

/** Takes what was bought out of the cart, and leaves anything added since. */
async function emptyCart(
  tx: Tx,
  { userId, guestTokenHash }: { userId: string | null; guestTokenHash: string | null },
  lines: Snapshot["lines"],
): Promise<void> {
  if (!userId && !guestTokenHash) return;
  const owner: CartOwner = userId ? { userId } : { tokenHash: guestTokenHash ?? "" };
  await lockCart(tx, owner);
  await tx.cart.updateMany({ where: owner, data: { couponId: null } });
  for (const { variantId, quantity } of lines) {
    const item = { variantId, cart: owner };
    await tx.cartItem.deleteMany({ where: { ...item, quantity: { lte: quantity } } });
    await tx.cartItem.updateMany({ where: { ...item, quantity: { gt: quantity } }, data: { quantity: { decrement: quantity } } });
  }
}

/** Checks a code again, counting payments in progress, so its limits cannot be passed by paying at once. */
async function requireCoupon(
  tx: Tx,
  code: string,
  subtotalCents: number,
  owner: CartOwner,
  email: string,
): Promise<string> {
  await tx.$queryRaw`SELECT 1 FROM "Coupon" WHERE "code" = ${code} FOR UPDATE`;
  const coupon = await tx.coupon.findUniqueOrThrow({ where: { code } });
  const inProgress = { couponId: coupon.id, status: "OPEN" as const };
  const open = await tx.checkoutAttempt.count({ where: inProgress });
  const problem = couponProblem({ ...coupon, redemptionCount: coupon.redemptionCount + open }, subtotalCents, new Date());
  if (problem) throw new AppError("CONFLICT", `${problem} Please remove it from your cart to continue.`);

  if (coupon.maxPerCustomer !== null) {
    const customer = { OR: [{ email }, ..."userId" in owner ? [{ userId: owner.userId }] : []] };
    const used =
      (await tx.couponRedemption.count({ where: { couponId: coupon.id, ...customer } })) +
      (await tx.checkoutAttempt.count({ where: { ...inProgress, ...customer } }));
    if (used >= coupon.maxPerCustomer) {
      throw new AppError("CONFLICT", "You’ve already used this discount code. Please remove it from your cart to continue.");
    }
  }
  return coupon.id;
}

/** Always in the same order, so two customers buying the same things cannot block each other. */
const inOrder = <Line extends { variantId: string }>(lines: Line[]) =>
  lines.toSorted((a, b) => (a.variantId < b.variantId ? -1 : 1));

async function holdStock(tx: Tx, { lines }: Snapshot): Promise<void> {
  for (const { variantId, quantity, productName } of inOrder(lines)) {
    // The check and the change are one step, so the last unit can only be held once.
    const held = await tx.$executeRaw`
      UPDATE "Inventory" SET "reserved" = "reserved" + ${quantity}, "updatedAt" = now() AT TIME ZONE 'UTC'
      WHERE "variantId" = ${variantId} AND "onHand" - "reserved" >= ${quantity}`;
    if (!held) {
      throw new AppError("CONFLICT", `Someone else is buying the last of ${productName}. Please check your cart.`);
    }
  }
}

async function settleStock(tx: Tx, checkoutAttemptId: string, status: "COMMITTED" | "RELEASED"): Promise<void> {
  const holds = await tx.stockReservation.findMany({ where: { checkoutAttemptId, status: "ACTIVE" } });
  for (const { variantId, quantity } of inOrder(holds)) {
    await tx.inventory.update({
      where: { variantId },
      data: {
        reserved: { decrement: quantity },
        ...(status === "COMMITTED" && { onHand: { decrement: quantity } }),
      },
    });
  }
  await tx.stockReservation.updateMany({ where: { checkoutAttemptId, status: "ACTIVE" }, data: { status } });
}
