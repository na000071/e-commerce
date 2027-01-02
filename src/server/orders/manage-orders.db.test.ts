import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { POST as receiveStripeMessage } from "@/app/api/webhooks/stripe/route";
import { checkoutInput } from "@/lib/checkout-input";
import type { Actor } from "@/server/auth/actor";
import { addToCart, getCart } from "@/server/cart/cart";
import { startCheckout, syncCheckout } from "@/server/checkout/checkout";
import { refundOrder } from "@/server/checkout/refunds";
import { db } from "@/server/db";
import { addReview, decideReview, listProductReviews, listReviews, reviewState } from "@/server/reviews/reviews";
import { getCustomer, listCustomers } from "@/server/customers/customers";
import { getSalesReport, getToDo } from "@/server/reports/sales";
import { seedSampleCatalog } from "../../../prisma/sample-catalog";
import { seedSampleOffers } from "../../../prisma/sample-offers";
import { eraseEverything } from "../../../tests/support/database";
import { FakeStripe, signedEvent } from "../../../tests/support/fake-stripe";
import { databaseTestOutbox, readEmails } from "../../../tests/support/outbox";
import * as manage from "./manage-orders";
import { getOrder } from "./orders";

const stripe = new FakeStripe(3102);
let admin: Actor;
let sara: Actor;
let email: string;

beforeAll(() => stripe.start());
beforeEach(async () => {
  await eraseEverything(db);
  await seedSampleCatalog(db);
  await seedSampleOffers(db);
  email = `${crypto.randomUUID()}@example.com`;
  admin = await db.user.create({ data: { name: "Admin", email: "admin@example.com", role: "ADMIN" } });
  sara = await db.user.create({ data: { name: "Sara Sample", email } });
});
afterAll(async () => {
  await stripe.stop();
  await db.$disconnect();
});

const emails = async (text: string) => (await readEmails(databaseTestOutbox, email)).filter((mail) => mail.includes(text));
const soap = () => db.productVariant.findFirstOrThrow({ where: { sku: { contains: "" }, name: "Small", product: { slug: "black-soap" } } });
const onHand = async () => (await db.inventory.findUniqueOrThrow({ where: { variantId: (await soap()).id } })).onHand;
const orderNow = (id: string) => db.order.findUniqueOrThrow({ where: { id }, include: { shipments: true, payments: { include: { refunds: true } } } });

/** Two soaps at $15 and $10 delivery to Ottawa: $40 and 13% tax is $45.20. */
async function buy() {
  const owner = { userId: sara.id };
  await addToCart(owner, (await soap()).id, 2);
  const cart = await getCart(owner);
  const rate = await db.shippingRate.findFirstOrThrow({ where: { name: { contains: "standard" } } });
  const input = checkoutInput.parse({
    fullName: "Sara Sample",
    line1: "1 Sample Street",
    city: "Ottawa",
    region: "ON",
    postalCode: "K1A 0B1",
    shippingRateId: rate.id,
    seenCents: cart.subtotalCents,
  });
  const session = (await startCheckout(owner, email, input)).split("/").at(-1) ?? "";
  stripe.pay(session);
  await syncCheckout(session);
  return db.order.findFirstOrThrow({ where: { checkoutAttempt: { stripeSessionId: session } } });
}

const refund = (amountCents: number, seenRefundedCents = 0, requestId = crypto.randomUUID()) => ({
  amountCents,
  seenRefundedCents,
  requestId,
  reason: "Broken lid",
});

function deliver(type: string, object: object) {
  const { body, signature } = signedEvent(type, "", undefined, object);
  return receiveStripeMessage(
    new Request("http://shop/api/webhooks/stripe", { method: "POST", body, headers: { "stripe-signature": signature } }),
  );
}

test("customers and guests can do none of this", async () => {
  const { id, number } = await buy();
  for (const actor of [sara, null]) {
    const attempts = [
      () => manage.listAllOrders(actor, { search: "", page: 1 }),
      () => manage.getOrderForStaff(actor, number),
      () => manage.startPreparing(actor, id),
      () => manage.shipOrder(actor, id, { carrier: "Sample", trackingNumber: "" }),
      () => manage.correctShipment(actor, id, { carrier: "Sample", trackingNumber: "" }),
      () => manage.markDelivered(actor, id),
      () => manage.cancelOrder(actor, id, true),
      () => refundOrder(actor, id, refund(100)),
      () => listCustomers(actor, { search: "", page: 1 }),
      () => getCustomer(actor, sara.id),
      () => listReviews(actor, { status: "PENDING", page: 1 }),
      () => decideReview(actor, "any", "APPROVED"),
      () => getSalesReport(actor, 7),
      () => getToDo(actor),
    ];
    for (const attempt of attempts) await expect(attempt()).rejects.toMatchObject({ code: "FORBIDDEN" });
  }
  expect(await orderNow(id)).toMatchObject({ status: "PAID", payments: [{ status: "SUCCEEDED" }] });
  expect(stripe.refunds).toHaveLength(0);
  expect(await db.auditLog.count()).toBe(0);
});

describe("sending", () => {
  test("moves forward step by step, tells the customer, and is recorded", async () => {
    const { id, number } = await buy();
    await expect(manage.markDelivered(admin, id)).rejects.toMatchObject({ code: "CONFLICT" });
    await manage.startPreparing(admin, id);
    await expect(manage.startPreparing(admin, id)).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(manage.shipOrder(admin, id, { carrier: " ", trackingNumber: "" })).rejects.toMatchObject({ code: "INVALID" });

    // Two people press the button at once, and only one parcel is recorded.
    const attempts = ["T-1", "T-1"].map((trackingNumber) => manage.shipOrder(admin, id, { carrier: "Sample Post", trackingNumber }));
    const results = await Promise.allSettled(attempts);
    expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await orderNow(id)).toMatchObject({ status: "SHIPPED", shipments: [{ trackingNumber: "T-1", deliveredAt: null }] });
    expect(await emails("is on its way")).toHaveLength(1);
    expect((await emails("is on its way"))[0]).toContain("Tracking number: T-1");

    expect(await manage.correctShipment(admin, id, { carrier: "Sample Post", trackingNumber: "T-2" })).toBe(true);
    expect(await getOrder(sara.id, number)).toMatchObject({ shipments: [{ trackingNumber: "T-2" }] });
    await manage.markDelivered(admin, id);
    expect(await orderNow(id)).toMatchObject({ status: "DELIVERED", shipments: [{ deliveredAt: expect.any(Date) }] });
    await expect(manage.cancelOrder(admin, id, true)).rejects.toMatchObject({ code: "CONFLICT" });

    const log = await db.auditLog.findMany({ where: { entityId: id }, orderBy: { createdAt: "asc" } });
    expect(log.map(({ action }) => action)).toEqual(["order.status", "order.status", "order.shipment", "order.status"]);
    expect(log.every(({ actorId }) => actorId === admin.id)).toBe(true);
  });

  test("the shop is told about a new order, without the customer's details", async () => {
    const { number } = await buy();
    const [alert] = (await readEmails(databaseTestOutbox, "shop@example.com")).filter((mail) => mail.includes(`/admin/orders/${number}`)).slice(-1);
    expect(alert).toContain("2 items, $45.20 CAD");
    expect(alert).not.toContain("Sample Street");
    expect(alert).not.toContain(email);
  });

  test("orders are found by number, name and email", async () => {
    const { number } = await buy();
    const found = async (search: string, status?: "PAID" | "SHIPPED") =>
      (await manage.listAllOrders(admin, { search, status, page: 1 })).orders.map((order) => order.number);
    expect(await found(String(number))).toEqual([number]);
    expect(await found("sara samp")).toEqual([number]);
    expect(await found(email.toUpperCase(), "PAID")).toEqual([number]);
    expect(await found("", "SHIPPED")).toEqual([]);
    expect(await found("%")).toEqual([]);
  });
});

describe("refunds", () => {
  beforeEach(() => void stripe.refunds.splice(0));

  test("part of a payment, then the rest, and never more", async () => {
    const { id, number } = await buy();
    await expect(refundOrder(admin, id, refund(4521))).rejects.toMatchObject({ code: "INVALID" });
    for (const amount of [0, -5, 1.5, NaN]) await expect(refundOrder(admin, id, refund(amount))).rejects.toMatchObject({ code: "INVALID" });

    await refundOrder(admin, id, refund(1500));
    expect(await orderNow(id)).toMatchObject({
      status: "PAID",
      payments: [{ status: "PARTIALLY_REFUNDED", refunds: [{ amountCents: 1500, status: "SUCCEEDED", reason: "Broken lid" }] }],
    });
    const [notice] = await emails("We have refunded");
    expect(notice).toContain("$15.00 CAD");
    expect(notice).not.toContain("Broken lid");
    expect(JSON.stringify(await getOrder(sara.id, number))).not.toContain("Broken lid");

    // A page opened before the first refund cannot send another.
    await expect(refundOrder(admin, id, refund(1500))).rejects.toMatchObject({ code: "CONFLICT" });
    await refundOrder(admin, id, refund(3020, 1500));
    expect(await manage.getOrderForStaff(admin, number)).toMatchObject({ refundedCents: 4520, refundableCents: 0, payments: [{ status: "REFUNDED" }] });
    await expect(manage.shipOrder(admin, id, { carrier: "Sample", trackingNumber: "" })).rejects.toMatchObject({ code: "CONFLICT" });
  });

  test("a double click sends the money once", async () => {
    const { id } = await buy();
    const same = refund(1000);
    await Promise.allSettled([refundOrder(admin, id, same), refundOrder(admin, id, same)]);
    expect(stripe.refunds).toHaveLength(1);
    expect((await orderNow(id)).payments[0]?.refunds).toHaveLength(1);
    expect(await emails("We have refunded")).toHaveLength(1);
  });

  test("refunds made in Stripe appear here, and one that fails later no longer counts", async () => {
    const { id, number } = await buy();
    const payment = (await orderNow(id)).payments[0]?.stripePaymentIntentId ?? "";
    const made = stripe.refund(payment, 2000);
    const replies = await Promise.all([deliver("refund.created", made), deliver("refund.updated", made)]);
    expect(replies.map(({ status }) => status)).toEqual([200, 200]);
    expect(await manage.getOrderForStaff(admin, number)).toMatchObject({ refundedCents: 2000, refundableCents: 2520 });
    expect(await emails("We have refunded")).toHaveLength(1);

    made.status = "failed";
    expect((await deliver("refund.failed", made)).status).toBe(200);
    expect(await manage.getOrderForStaff(admin, number)).toMatchObject({ refundedCents: 0, payments: [{ status: "SUCCEEDED", refunds: [{ status: "FAILED" }] }] });
    expect((await deliver("refund.created", { ...made, payment_intent: "pi_of_another_shop" })).status).toBe(200);
    expect(await db.refund.count()).toBe(1);
  });

  test("when Stripe refuses, nothing is recorded as refunded", async () => {
    const { id } = await buy();
    stripe.failNext = true;
    await expect(refundOrder(admin, id, refund(1000))).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await orderNow(id)).toMatchObject({ payments: [{ status: "SUCCEEDED", refunds: [] }] });
  });
});

describe("cancelling", () => {
  test("refunds what is left, returns the stock once, and tells the customer", async () => {
    const before = await onHand();
    const { id } = await buy();
    expect(await onHand()).toBe(before - 2);
    await refundOrder(admin, id, refund(1000));
    await Promise.allSettled([manage.cancelOrder(admin, id, true), manage.cancelOrder(admin, id, true)]);
    const order = await orderNow(id);
    expect(order).toMatchObject({ status: "CANCELLED", payments: [{ status: "REFUNDED" }] });
    expect(order.payments[0]?.refunds.map(({ amountCents }) => amountCents).sort()).toEqual([1000, 3520]);
    expect(await onHand()).toBe(before);
    expect(await db.inventoryMovement.findMany({ where: { orderId: id, reason: "RETURN" } })).toMatchObject([{ delta: 2, actorId: admin.id }]);
    expect(await emails("is cancelled")).toHaveLength(1);
  });

  test("leaves the order alone when Stripe refuses, and can keep damaged stock out", async () => {
    const before = await onHand();
    const { id } = await buy();
    stripe.failNext = true;
    await expect(manage.cancelOrder(admin, id, true)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await orderNow(id)).toMatchObject({ status: "PAID" });
    expect(await onHand()).toBe(before - 2);
    await manage.cancelOrder(admin, id, false);
    expect(await orderNow(id)).toMatchObject({ status: "CANCELLED" });
    expect(await onHand()).toBe(before - 2);
  });
});

describe("reviews", () => {
  const review = { rating: 4, title: null, body: "Leaves my skin soft." };

  test("only buyers can write one, once, and it appears after approval", async () => {
    await expect(addReview(sara.id, "black-soap", review)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await reviewState(sara.id, "black-soap")).toBe("not-bought");
    await buy();
    expect(await reviewState(sara.id, "black-soap")).toBe("can-review");
    await expect(addReview(sara.id, "henna-paste", review)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await Promise.allSettled([addReview(sara.id, "black-soap", review), addReview(sara.id, "black-soap", review)]);
    expect(await db.review.count()).toBe(1);
    expect(await listProductReviews("black-soap")).toMatchObject({ reviews: [], count: 0, average: null });

    const { reviews } = await listReviews(admin, { status: "PENDING", page: 1 });
    await decideReview(admin, reviews[0]?.id ?? "", "APPROVED");
    const shown = await listProductReviews("black-soap");
    expect(shown).toMatchObject({ count: 1, average: 4, reviews: [{ name: "Sara S.", body: review.body }] });
    expect(JSON.stringify(shown)).not.toContain(email);
    await decideReview(admin, reviews[0]?.id ?? "", "REJECTED");
    expect(await listProductReviews("black-soap")).toMatchObject({ count: 0 });
  });
});

describe("figures", () => {
  test("sales fall on the right day in Toronto, and refunds are counted apart", async () => {
    const [late, early, old] = [await buy(), await buy(), await buy()];
    const at = (id: string, createdAt: string) => db.order.update({ where: { id }, data: { createdAt: new Date(createdAt) } });
    await at(late.id, "2027-01-15T04:59:00Z"); // 11:59 p.m. on the 14th
    await at(early.id, "2027-01-15T05:00:00Z"); // Midnight on the 15th
    await at(old.id, "2027-01-09T04:59:00Z"); // One minute before the seven days start
    await refundOrder(admin, early.id, refund(700));
    await db.refund.updateMany({ data: { createdAt: new Date("2027-01-15T06:00:00Z") } });

    const week = await getSalesReport(admin, 7, new Date("2027-01-15T20:00:00Z"));
    expect(week.bars).toHaveLength(7);
    expect(week.bars.slice(-2)).toEqual([
      { firstDay: "2027-01-14", lastDay: "2027-01-14", orders: 1, cents: 3000 },
      { firstDay: "2027-01-15", lastDay: "2027-01-15", orders: 1, cents: 3000 },
    ]);
    expect(week).toMatchObject({ salesCents: 6000, previousSalesCents: 3000, orders: 2, itemsSold: 4, refundedCents: 700 });
    expect(week.best).toMatchObject([{ units: 4, cents: 6000 }]);

    const quarter = await getSalesReport(admin, 90, new Date("2027-01-15T20:00:00Z"));
    expect(quarter.bars).toHaveLength(13);
    expect(quarter.bars[0]?.firstDay).toBe("2026-10-18");
    expect(quarter.bars.at(-1)).toMatchObject({ firstDay: "2027-01-09", lastDay: "2027-01-15", orders: 2 });
    expect(quarter.salesCents).toBe(9000);
    expect(await getToDo(admin)).toMatchObject({ received: 3, preparing: 0, pendingReviews: 0 });
    expect(await getCustomer(admin, sara.id)).toMatchObject({ orderCount: 3, paidCents: 13560 });
  });
});
