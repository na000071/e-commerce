import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { POST as receiveStripeMessage } from "@/app/api/webhooks/stripe/route";
import { GET as runCleanUp } from "@/app/api/cron/clean-up/route";
import { checkoutInput } from "@/lib/checkout-input";
import { addToCart, applyCoupon, getCart, setCartQuantity, type CartOwner } from "@/server/cart/cart";
import { db } from "@/server/db";
import { getCheckoutResult, getOrder, listOrders } from "@/server/orders/orders";
import { seedSampleCatalog } from "../../../prisma/sample-catalog";
import { seedSampleOffers } from "../../../prisma/sample-offers";
import { eraseEverything } from "../../../tests/support/database";
import { FakeStripe, signedEvent } from "../../../tests/support/fake-stripe";
import { databaseTestOutbox, readEmails } from "../../../tests/support/outbox";
import { cancelOpenCheckouts, startCheckout, syncCheckout } from "./checkout";

const stripe = new FakeStripe(3102);
const sara: CartOwner = { tokenHash: "sara" };
const omar: CartOwner = { tokenHash: "omar" };

beforeAll(() => stripe.start());
beforeEach(async () => {
  await eraseEverything(db);
  await seedSampleCatalog(db);
  await seedSampleOffers(db);
});
afterAll(async () => {
  await stripe.stop();
  await db.$disconnect();
});

async function size(slug: string, name = "Standard"): Promise<string> {
  return (await db.productVariant.findFirstOrThrow({ where: { name, product: { slug } } })).id;
}

async function rateId(name: string): Promise<string> {
  return (await db.shippingRate.findFirstOrThrow({ where: { name: { contains: name } } })).id;
}

/** Fills in the form as a customer looking at their current cart would. */
async function form(owner: CartOwner, changes: Record<string, unknown> = {}) {
  const cart = await getCart(owner);
  return checkoutInput.parse({
    fullName: "Sara Sample",
    line1: "1 Sample Street",
    city: "Ottawa",
    region: "ON",
    postalCode: "K1A 0B1",
    shippingRateId: await rateId("standard"),
    seenCents: cart.subtotalCents - cart.discountCents,
    ...changes,
  });
}

async function start(owner: CartOwner, email = "sara@example.com", changes?: Record<string, unknown>) {
  const url = await startCheckout(owner, email, await form(owner, changes));
  return url.split("/").at(-1) ?? "";
}

const stock = (variantId: string) =>
  db.inventory.findUniqueOrThrow({ where: { variantId }, select: { onHand: true, reserved: true } });

function deliver({ body, signature }: { body: string; signature: string }) {
  const headers = { "stripe-signature": signature };
  return receiveStripeMessage(new Request("http://shop/api/webhooks/stripe", { method: "POST", body, headers }));
}

describe("paying", () => {
  test("a payment becomes one order with the right totals, stock, discount and email", async () => {
    const soap = await size("black-soap", "Small"); // $15
    const henna = await size("henna-paste"); // $12
    const before = await stock(soap);
    await addToCart(sara, soap, 4);
    await addToCart(sara, henna, 1);
    await applyCoupon(sara, "SAMPLE10");
    const email = `${crypto.randomUUID()}@example.com`;

    const session = await start(sara, email);
    expect(await stock(soap)).toEqual({ onHand: before.onHand, reserved: 4 });
    expect(await db.order.count()).toBe(0);

    stripe.pay(session);
    const message = signedEvent("checkout.session.completed", session);
    expect((await deliver(message)).status).toBe(200);

    // $72 - $7.20 + $10 delivery = $74.80, and 13% of that is $9.72.
    const order = await db.order.findFirstOrThrow({ include: { items: true, payments: true, movements: true, couponRedemption: true } });
    expect(order).toMatchObject({
      subtotalCents: 7200,
      discountCents: 720,
      shippingCents: 1000,
      taxCents: 972,
      totalCents: 8452,
      couponCode: "SAMPLE10",
      shipCity: "Ottawa",
      shipPostalCode: "K1A 0B1",
      status: "PAID",
    });
    expect(order.items).toHaveLength(2);
    expect(order.payments).toMatchObject([{ amountCents: 8452, stripePaymentIntentId: `pi_${session}` }]);
    expect(order.movements.map(({ delta, reason }) => [delta, reason]).sort()).toEqual([[-1, "SALE"], [-4, "SALE"]]);
    expect(order.couponRedemption).toMatchObject({ amountCents: 720, email });
    expect(await stock(soap)).toEqual({ onHand: before.onHand - 4, reserved: 0 });
    expect(await getCart(sara)).toMatchObject({ lines: [], coupon: null });

    // The same message again, the same news in a new message, and all at once.
    const again = [message, message, signedEvent("checkout.session.completed", session)];
    for (const reply of await Promise.all(again.map(deliver))) expect(reply.status).toBe(200);
    expect(await db.order.count()).toBe(1);
    expect(await stock(soap)).toEqual({ onHand: before.onHand - 4, reserved: 0 });
    expect(await db.coupon.findUnique({ where: { code: "SAMPLE10" } })).toMatchObject({ redemptionCount: 1 });
    const emails = await readEmails(databaseTestOutbox, email);
    expect(emails).toHaveLength(1);
    expect(emails[0]).toContain("Total paid: $84.52 CAD");
    expect(emails[0]).not.toContain("Sara");
  });

  test("different messages arriving together still make one order", async () => {
    await addToCart(sara, await size("henna-paste"), 1);
    const session = await start(sara);
    stripe.pay(session);
    const twin = signedEvent("checkout.session.completed", session);
    const others = Array.from({ length: 4 }, () => signedEvent("checkout.session.completed", session));
    const replies = await Promise.all([twin, twin, twin, twin, ...others].map(deliver));
    expect(replies.map(({ status }) => status)).toEqual(Array(8).fill(200));
    expect(await db.order.count()).toBe(1);
  });

  test("the payment page gets exactly the server's numbers", async () => {
    await addToCart(sara, await size("henna-paste"), 2);
    const session = await start(sara);
    expect(stripe.pages.get(session)).toMatchObject({ lineCents: 2400, discountCents: 0, shippingCents: 1000, taxCents: 442 });
    expect(stripe.pages.get(session)?.fields).toMatchObject({
      "line_items[0][price_data][product_data][name]": "Henna paste",
      "allowed_payment_method_types[0]": "card",
      cancel_url: "http://localhost:3000/checkout/cancelled",
    });
  });

  test("an order that costs nothing works without a payment", async () => {
    await db.coupon.create({ data: { code: "FREE", type: "PERCENT", percentOff: 100 } });
    await db.shippingRate.updateMany({ data: { priceCents: 0 } });
    await addToCart(sara, await size("henna-paste"), 1);
    await applyCoupon(sara, "FREE");
    const session = await start(sara);
    stripe.pay(session);
    expect(await syncCheckout(session)).toBe("COMPLETED");
    expect(await db.order.findFirst({ include: { payments: true } })).toMatchObject({ totalCents: 0, payments: [] });
  });

  test("something added to the cart while paying stays there", async () => {
    const henna = await size("henna-paste");
    await addToCart(sara, henna, 1);
    const session = await start(sara);
    await addToCart(sara, henna, 2);
    await addToCart(sara, await size("black-soap", "Small"), 1);
    stripe.pay(session);
    await syncCheckout(session);
    expect((await getCart(sara)).lines.map(({ productName, quantity }) => [productName, quantity])).toEqual([
      ["Henna paste", 2],
      ["Moroccan black soap", 1],
    ]);
  });

  test("a payment that differs from what was opened is never hidden", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await addToCart(sara, await size("henna-paste"), 1);
    const session = await start(sara);
    const page = stripe.pages.get(session);
    if (page) page.lineCents = 1;
    stripe.pay(session);
    expect((await deliver(signedEvent("checkout.session.completed", session))).status).toBe(500);
    expect(await db.order.count()).toBe(0);
    expect(await db.webhookEvent.findFirst()).toMatchObject({ processedAt: null });
    vi.restoreAllMocks();
  });
});

describe("messages", () => {
  test("only Stripe can report a payment, and a false report changes nothing", async () => {
    await addToCart(sara, await size("henna-paste"), 1);
    const session = await start(sara);
    const real = signedEvent("checkout.session.completed", session);
    expect((await deliver({ ...real, signature: "" })).status).toBe(400);
    expect((await deliver({ ...real, signature: "t=1,v1=00" })).status).toBe(400);
    expect((await deliver({ ...real, body: `${real.body} ` })).status).toBe(400);
    // Even a signed message is checked with Stripe, where this page is still unpaid.
    expect((await deliver(real)).status).toBe(200);
    expect(await db.order.count()).toBe(0);
    expect((await deliver(signedEvent("checkout.session.completed", "cs_test_from_another_shop"))).status).toBe(200);
    expect((await deliver(signedEvent("customer.created", "cus_1"))).status).toBe(200);
  });
});

describe("stock", () => {
  test("two people cannot pay for the same last units", async () => {
    const scrub = await size("body-scrub-two"); // 3 in stock
    for (const owner of [sara, omar]) await addToCart(owner, scrub, 2);
    const results = await Promise.allSettled([start(sara), start(omar, "omar@example.com")]);
    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    expect(results.find(({ status }) => status === "rejected")).toMatchObject({ reason: { code: "CONFLICT" } });
    expect(await stock(scrub)).toEqual({ onHand: 3, reserved: 2 });
  });

  test("a double click holds the stock once", async () => {
    const scrub = await size("body-scrub-two");
    await addToCart(sara, scrub, 1);
    await Promise.allSettled([start(sara), start(sara)]);
    expect(await db.checkoutAttempt.count({ where: { status: "OPEN" } })).toBeLessThanOrEqual(1);
    expect((await stock(scrub)).reserved).toBeLessThanOrEqual(1);
  });

  test("going back keeps the cart usable, and trying again replaces the first hold", async () => {
    const scrub = await size("body-scrub-two");
    await addToCart(sara, scrub, 3);
    const first = await start(sara);
    expect(await getCart(sara)).toMatchObject({ isReady: true });
    await setCartQuantity(sara, scrub, 2);
    await expect(addToCart(omar, scrub, 1)).rejects.toMatchObject({ message: "This is out of stock." });

    const second = await start(sara);
    expect(stripe.pages.get(first)?.status).toBe("expired");
    expect(stripe.pages.get(second)?.status).toBe("open");
    expect(await stock(scrub)).toEqual({ onHand: 3, reserved: 2 });
  });

  test("cancelling releases the stock, and can be repeated", async () => {
    const scrub = await size("body-scrub-two");
    await addToCart(sara, scrub, 3);
    const session = await start(sara);
    expect(await cancelOpenCheckouts(omar)).toBeNull();
    expect((await stock(scrub)).reserved).toBe(3);
    expect(await cancelOpenCheckouts(sara)).toBeNull();
    expect(await cancelOpenCheckouts(sara)).toBeNull();
    expect((await deliver(signedEvent("checkout.session.expired", session))).status).toBe(200);
    expect(await stock(scrub)).toEqual({ onHand: 3, reserved: 0 });
    expect((await getCart(sara)).itemCount).toBe(3);
  });

  test("paying and then starting again shows the finished order instead of charging twice", async () => {
    await addToCart(sara, await size("henna-paste"), 1);
    const input = await form(sara);
    const session = await start(sara);
    stripe.pay(session); // Its message has not arrived yet.
    expect(await startCheckout(sara, "sara@example.com", input)).toMatch(/^\/checkout\/complete\?checkout=/);
    expect(await db.order.count()).toBe(1);
  });

  test("an outage at Stripe releases the stock", async () => {
    const scrub = await size("body-scrub-two");
    await addToCart(sara, scrub, 1);
    stripe.failNext = true;
    await expect(start(sara)).rejects.toThrow("Stand-in failure.");
    expect(await stock(scrub)).toEqual({ onHand: 3, reserved: 0 });
    await start(sara);
  });
});

describe("starting", () => {
  test("a changed price, a missing product or a wrong delivery method is refused", async () => {
    const henna = await size("henna-paste");
    await addToCart(sara, henna, 1);
    const seen = await form(sara);
    await db.productVariant.update({ where: { id: henna }, data: { priceCents: 1300 } });
    const go = (input: typeof seen) => startCheckout(sara, "sara@example.com", input);
    await expect(go(seen)).rejects.toMatchObject({ message: expect.stringContaining("price of your order has changed") });
    await expect(go({ ...seen, seenCents: 1 })).rejects.toMatchObject({ code: "CONFLICT" });

    const northern = { ...(await form(sara)), shippingRateId: await rateId("northern") };
    await expect(go(northern)).rejects.toMatchObject({ fields: { shippingRateId: expect.any(String) } });
    await expect(go({ ...northern, region: "NU" })).resolves.toContain("/pay/");

    await db.product.update({ where: { slug: "henna-paste" }, data: { status: "ARCHIVED" } });
    await expect(go(await form(sara))).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(startCheckout(omar, "omar@example.com", seen)).rejects.toMatchObject({ code: "CONFLICT" });
  });

  test("discount limits count payments in progress", async () => {
    await db.coupon.create({ data: { code: "ONCE", type: "PERCENT", percentOff: 10, maxRedemptions: 1 } });
    const henna = await size("henna-paste");
    for (const owner of [sara, omar]) {
      await addToCart(owner, henna, 1);
      await applyCoupon(owner, "ONCE");
    }
    const results = await Promise.allSettled([start(sara), start(omar, "omar@example.com")]);
    expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  test("a code limited per customer follows the email address", async () => {
    await db.coupon.create({ data: { code: "WELCOME", type: "PERCENT", percentOff: 10, maxPerCustomer: 1 } });
    const henna = await size("henna-paste");
    await addToCart(sara, henna, 1);
    await applyCoupon(sara, "WELCOME");
    const session = await start(sara);
    stripe.pay(session);
    await syncCheckout(session);

    await addToCart(omar, henna, 1);
    await applyCoupon(omar, "WELCOME");
    await expect(start(omar)).rejects.toMatchObject({ message: expect.stringContaining("already used") });
    await expect(start(omar, "omar@example.com")).resolves.toBeTruthy();
  });
});

describe("seeing orders", () => {
  test("only the account or browser that ordered can see it", async () => {
    const user = await db.user.create({ data: { name: "Sara", email: "sara@example.com" } });
    const other = await db.user.create({ data: { name: "Omar", email: "omar@example.com" } });
    const owner = { userId: user.id };
    await addToCart(owner, await size("henna-paste"), 1);
    const session = await start(owner);
    const { id } = await db.checkoutAttempt.findFirstOrThrow();
    expect(await getCheckoutResult(owner, id)).toEqual({ status: "OPEN", order: null });
    stripe.pay(session);
    await syncCheckout(session);

    const { number } = await db.order.findFirstOrThrow();
    expect(await getCheckoutResult(owner, id)).toMatchObject({ status: "COMPLETED", order: { number } });
    expect(await getCheckoutResult(omar, id)).toBeNull();
    expect(await getCheckoutResult({ userId: other.id }, id)).toBeNull();
    expect(await getOrder(user.id, number)).toMatchObject({ totalCents: 2486, items: [{ productName: "Henna paste" }] });
    expect(await getOrder(other.id, number)).toBeNull();
    expect((await listOrders(user.id, 1)).orders).toHaveLength(1);
    expect((await listOrders(other.id, 1)).orders).toEqual([]);
  });
});

describe("clean-up", () => {
  const cleanUp = (secret: string) =>
    runCleanUp(new Request("http://shop/api/cron/clean-up", { headers: { authorization: `Bearer ${secret}` } }));

  test("needs the secret", async () => {
    expect((await cleanUp("")).status).toBe(404);
    expect((await cleanUp("wrong")).status).toBe(404);
  });

  test("settles forgotten checkouts either way and removes what expired", async () => {
    const scrub = await size("body-scrub-two");
    const henna = await size("henna-paste");
    await addToCart(sara, scrub, 2);
    await addToCart(omar, henna, 1);
    await start(sara);
    stripe.pay(await start(omar, "omar@example.com"));
    const past = new Date(Date.now() - 1000);
    await db.checkoutAttempt.updateMany({ data: { expiresAt: past } });
    await db.rateLimit.create({ data: { key: "old", count: 1, resetsAt: past } });

    const reply = await cleanUp("only-for-tests-never-used-on-a-real-site");
    expect(await reply.json()).toMatchObject({ settledCheckouts: 2, rateLimits: 1, carts: 0, unpaidCheckouts: 0 });
    expect(await stock(scrub)).toEqual({ onHand: 3, reserved: 0 });
    expect(await db.order.findMany()).toMatchObject([{ email: "omar@example.com" }]);

    await db.$executeRaw`UPDATE "CheckoutAttempt" SET "updatedAt" = now() - interval '31 days'`;
    await db.cart.updateMany({ data: { expiresAt: past } });
    const later = await cleanUp("only-for-tests-never-used-on-a-real-site");
    expect(await later.json()).toMatchObject({ settledCheckouts: 0, unpaidCheckouts: 1, carts: 2 });
    expect(await db.order.count()).toBe(1);
  });
});
