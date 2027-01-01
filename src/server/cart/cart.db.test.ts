import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { db } from "@/server/db";
import { seedSampleCatalog } from "../../../prisma/sample-catalog";
import { seedSampleOffers } from "../../../prisma/sample-offers";
import { eraseEverything } from "../../../tests/support/database";
import { addToCart, applyCoupon, countCartItems, getCart, moveGuestCart, removeCoupon, removeFromCart, setCartQuantity } from "./cart";

const mine = { tokenHash: "my-cart-key" };
const theirs = { tokenHash: "someone-elses-key" };

beforeEach(async () => {
  await eraseEverything(db);
  await seedSampleCatalog(db);
  await seedSampleOffers(db);
});
afterAll(() => db.$disconnect());

async function size(slug: string, name = "Standard"): Promise<string> {
  return (await db.productVariant.findFirstOrThrow({ where: { name, product: { slug } } })).id;
}

describe("adding", () => {
  test("a visitor without a cart sees an empty one, and nothing is stored", async () => {
    expect(await getCart(null)).toMatchObject({ lines: [], subtotalCents: 0, isReady: false });
    expect(await getCart({ tokenHash: "unknown" })).toMatchObject({ lines: [] });
    expect(await db.cart.count()).toBe(0);
  });

  test("the same size adds up on one line, with totals from the database", async () => {
    const soap = await size("black-soap", "Large"); // $25
    await addToCart(mine, soap, 1);
    await addToCart(mine, soap, 2);
    await addToCart(mine, await size("henna-paste"), 1); // $12
    const cart = await getCart(mine);
    expect(cart.lines.map((line) => [line.productName, line.variantName, line.quantity, line.totalCents])).toEqual([
      ["Moroccan black soap", "Large", 3, 7500],
      ["Henna paste", null, 1, 1200],
    ]);
    expect(cart).toMatchObject({ itemCount: 4, subtotalCents: 8700, isReady: true });
    expect(await countCartItems(mine)).toBe(4);
  });

  test("the total in the cart cannot pass the stock, and a refusal changes nothing", async () => {
    const scrub = await size("body-scrub-two"); // 3 in stock
    await addToCart(mine, scrub, 2);
    await expect(addToCart(mine, scrub, 2)).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("Only 3 left") });
    expect(await countCartItems(mine)).toBe(2);
  });

  test("a refused first item leaves no empty cart behind", async () => {
    await expect(addToCart(mine, await size("body-butter-two"), 1)).rejects.toMatchObject({ message: "This is out of stock." });
    await expect(addToCart(mine, "not-a-size", 1)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await db.cart.count()).toBe(0);
  });

  test("the per-item limit applies to the total", async () => {
    const henna = await size("henna-paste"); // 50 in stock
    await addToCart(mine, henna, 20);
    await expect(addToCart(mine, henna, 1)).rejects.toMatchObject({ message: expect.stringContaining("up to 20") });
  });

  test("drafts, archived products and retired sizes cannot be added", async () => {
    const powder = await size("beauty-powder");
    for (const status of ["DRAFT", "ARCHIVED"] as const) {
      await db.product.update({ where: { slug: "beauty-powder" }, data: { status } });
      await expect(addToCart(mine, powder, 1)).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
    await db.product.update({ where: { slug: "beauty-powder" }, data: { status: "ACTIVE" } });
    await db.productVariant.update({ where: { id: powder }, data: { isActive: false } });
    await expect(addToCart(mine, powder, 1)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  test("quick repeated clicks all count, and never pass the stock", async () => {
    const oil = await size("body-oil-two"); // 15 in stock
    const clicks = await Promise.allSettled(Array.from({ length: 5 }, () => addToCart(mine, oil, 4)));
    expect(clicks.filter((click) => click.status === "fulfilled")).toHaveLength(3);
    expect(await countCartItems(mine)).toBe(12);
    expect(await db.cart.count()).toBe(1);
  });
});

describe("changing", () => {
  test("quantity can be set and items removed", async () => {
    const soap = await size("black-soap", "Small");
    await addToCart(mine, soap, 5);
    await setCartQuantity(mine, soap, 2);
    expect(await countCartItems(mine)).toBe(2);
    await expect(setCartQuantity(mine, soap, 41)).rejects.toMatchObject({ code: "CONFLICT" });
    await removeFromCart(mine, soap);
    await removeFromCart(mine, soap);
    expect((await getCart(mine)).lines).toEqual([]);
  });

  test("one visitor can never read or change another's cart", async () => {
    const soap = await size("black-soap", "Small");
    await addToCart(theirs, soap, 3);
    await addToCart(mine, await size("henna-paste"), 1);

    await expect(setCartQuantity(mine, soap, 1)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await removeFromCart(mine, soap);
    await applyCoupon(mine, "SAMPLE10");
    expect(await getCart(theirs)).toMatchObject({ itemCount: 3, coupon: null });
  });

  test("an expired cart is empty and is replaced by a fresh one", async () => {
    await addToCart(mine, await size("henna-paste"), 2);
    await db.cart.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await getCart(mine)).lines).toEqual([]);
    expect(await countCartItems(mine)).toBe(0);
    await addToCart(mine, await size("black-soap", "Small"), 1);
    expect((await getCart(mine)).lines.map((line) => line.slug)).toEqual(["black-soap"]);
  });
});

describe("when the shop changes after something is in the cart", () => {
  test("a new price applies at once", async () => {
    const henna = await size("henna-paste");
    await addToCart(mine, henna, 2);
    await db.productVariant.update({ where: { id: henna }, data: { priceCents: 1300 } });
    expect((await getCart(mine)).subtotalCents).toBe(2600);
  });

  test("reduced stock is flagged, and sold-out items leave the totals", async () => {
    const henna = await size("henna-paste");
    const powder = await size("beauty-powder");
    await addToCart(mine, henna, 4);
    await addToCart(mine, powder, 1);
    await db.inventory.update({ where: { variantId: henna }, data: { onHand: 3, reserved: 1 } });
    await db.product.update({ where: { slug: "beauty-powder" }, data: { status: "ARCHIVED" } });

    const cart = await getCart(mine);
    expect(cart.lines[0]).toMatchObject({ isUnavailable: false, problem: expect.stringContaining("Only 2 left") });
    expect(cart.lines[1]).toMatchObject({ isUnavailable: true });
    expect(cart).toMatchObject({ subtotalCents: 4800, isReady: false });
  });
});

describe("discount codes", () => {
  test("a code works in any letter case and follows the cart", async () => {
    const soap = await size("black-soap", "Large");
    await addToCart(mine, soap, 2);
    await applyCoupon(mine, " sample10 ");
    expect(await getCart(mine)).toMatchObject({ subtotalCents: 5000, discountCents: 500, coupon: { code: "SAMPLE10" } });
    await setCartQuantity(mine, soap, 1);
    expect((await getCart(mine)).discountCents).toBe(250);
    await removeCoupon(mine);
    expect(await getCart(mine)).toMatchObject({ discountCents: 0, coupon: null });
  });

  test("a code that stops qualifying gives no discount and says why", async () => {
    const soap = await size("black-soap", "Large");
    await addToCart(mine, soap, 2);
    await applyCoupon(mine, "SAMPLE5"); // needs $40
    expect((await getCart(mine)).discountCents).toBe(500);
    await setCartQuantity(mine, soap, 1);
    expect(await getCart(mine)).toMatchObject({ discountCents: 0, coupon: { problem: expect.stringContaining("$40.00") } });
  });

  test("unknown and switched-off codes get the same answer", async () => {
    await addToCart(mine, await size("henna-paste"), 1);
    await db.coupon.update({ where: { code: "SAMPLE10" }, data: { isActive: false } });
    const reply = (code: string) => applyCoupon(mine, code).catch((error: Error) => error.message);
    expect(await reply("SAMPLE10")).toBe(await reply("NOPE"));
    await expect(applyCoupon({ tokenHash: "no-cart" }, "SAMPLE5")).rejects.toMatchObject({ code: "CONFLICT" });
  });
});

describe("signing in", () => {
  const newUser = async (email = "a@example.com") => (await db.user.create({ data: { name: "A", email } })).id;

  test("an account's cart does not expire, and is separate from guests and other accounts", async () => {
    const account = { userId: await newUser() };
    await addToCart(account, await size("henna-paste"), 2);
    expect(await db.cart.findFirst()).toMatchObject({ expiresAt: null, tokenHash: null });
    expect(await countCartItems(account)).toBe(2);
    expect(await countCartItems({ userId: await newUser("b@example.com") })).toBe(0);
    expect(await countCartItems(mine)).toBe(0);
  });

  test("a guest's cart and discount code move into the account", async () => {
    const userId = await newUser();
    await addToCart(mine, await size("henna-paste"), 2);
    await applyCoupon(mine, "SAMPLE10");
    await moveGuestCart(mine.tokenHash, userId);
    expect(await getCart({ userId })).toMatchObject({ itemCount: 2, coupon: { code: "SAMPLE10" } });
    expect(await getCart(mine)).toMatchObject({ lines: [] });
    expect(await db.cart.count()).toBe(1);
  });

  test("the larger quantity wins when both carts hold an item, and other items are kept", async () => {
    const userId = await newUser();
    const [henna, soap, powder] = [await size("henna-paste"), await size("black-soap", "Small"), await size("beauty-powder")];
    await addToCart({ userId }, henna, 5);
    await addToCart({ userId }, soap, 1);
    await addToCart(mine, henna, 2);
    await addToCart(mine, soap, 4);
    await addToCart(mine, powder, 1);
    await moveGuestCart(mine.tokenHash, userId);
    const { lines } = await getCart({ userId });
    expect(Object.fromEntries(lines.map((line) => [line.slug, line.quantity]))).toEqual({
      "henna-paste": 5,
      "black-soap": 4,
      "beauty-powder": 1,
    });
  });

  test("an expired guest cart is not moved, and signing in twice at once moves it once", async () => {
    const userId = await newUser();
    await addToCart(mine, await size("henna-paste"), 3);
    await db.cart.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    await moveGuestCart(mine.tokenHash, userId);
    expect(await countCartItems({ userId })).toBe(0);

    await addToCart(mine, await size("henna-paste"), 3);
    await Promise.all([moveGuestCart(mine.tokenHash, userId), moveGuestCart(mine.tokenHash, userId)]);
    expect(await countCartItems({ userId })).toBe(3);
  });
});
