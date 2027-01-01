import { afterAll, beforeEach, describe, expect, test } from "vitest";
import type { ProductInput } from "@/lib/catalog-input";
import type { Actor } from "@/server/auth/actor";
import { db } from "@/server/db";
import type { AppError } from "@/server/errors";
import { eraseEverything } from "../../../tests/support/database";
import { getProduct } from "./catalog";
import {
  adjustStock,
  archiveProduct,
  createCategory,
  createProduct,
  deleteCategory,
  deleteProduct,
  updateCategory,
  updateProduct,
} from "./manage-catalog";

let admin: Actor;
let customer: Actor;
let categoryId: string;

beforeEach(async () => {
  await eraseEverything(db);
  admin = await db.user.create({ data: { name: "Admin", email: "admin@example.com", role: "ADMIN" } });
  customer = await db.user.create({ data: { name: "Customer", email: "customer@example.com" } });
  categoryId = await createCategory(admin, { slug: "bath", name: "Bath" });
});
afterAll(() => db.$disconnect());

const product = (changes: Partial<ProductInput> = {}): ProductInput => ({
  slug: "clay",
  name: "Clay",
  status: "ACTIVE",
  categoryId,
  variants: [
    { name: "Small", sku: "CLAY-S", priceCents: 1500 },
    { name: "Large", sku: "CLAY-L", priceCents: 2500 },
  ],
  ...changes,
});

const variantsOf = (productId: string) =>
  db.productVariant.findMany({ where: { productId }, orderBy: { position: "asc" } });

async function firstVariant(productId: string) {
  const [variant] = await variantsOf(productId);
  if (!variant) throw new Error("Expected a size");
  return variant;
}

/** Records a sale of one unit, as checkout will in Milestone 7. */
async function sell(variantId: string) {
  const amounts = { subtotalCents: 1500, discountCents: 0, shippingCents: 0 };
  const attempt = await db.checkoutAttempt.create({
    data: { ...amounts, email: "a@example.com", snapshot: {}, expiresAt: new Date() },
  });
  await db.order.create({
    data: {
      ...amounts,
      checkoutAttemptId: attempt.id,
      email: "a@example.com",
      currency: "CAD",
      taxCents: 0,
      totalCents: 1500,
      shippingMethod: "Test",
      shipFullName: "Test",
      shipLine1: "Test",
      shipCity: "Ottawa",
      shipRegion: "ON",
      shipPostalCode: "K1A 0B1",
      shipCountryCode: "CA",
      items: {
        create: { variantId, productName: "Clay", variantName: "Small", sku: "CLAY-S", unitPriceCents: 1500, quantity: 1, totalCents: 1500 },
      },
    },
  });
}

test("customers and visitors cannot use any admin function", async () => {
  const id = await createProduct(admin, product());
  const { id: variantId } = await firstVariant(id);
  for (const actor of [customer, null]) {
    const attempts = [
      () => createCategory(actor, { slug: "x", name: "X" }),
      () => updateCategory(actor, categoryId, { slug: "x", name: "X" }),
      () => deleteCategory(actor, categoryId),
      () => createProduct(actor, product({ slug: "x" })),
      () => updateProduct(actor, id, product()),
      () => archiveProduct(actor, id),
      () => deleteProduct(actor, id),
      () => adjustStock(actor, { variantId, delta: 5, reason: "RESTOCK" }),
    ];
    for (const attempt of attempts) await expect(attempt()).rejects.toMatchObject({ code: "FORBIDDEN" });
  }
  expect(await db.product.count()).toBe(1);
});

describe("products", () => {
  test("a new product appears in the shop with no stock", async () => {
    await createProduct(admin, product());
    expect(await getProduct("clay")).toMatchObject({
      name: "Clay",
      variants: [
        { name: "Small", priceCents: 1500, availability: "out_of_stock" },
        { name: "Large", priceCents: 2500, availability: "out_of_stock" },
      ],
    });
  });

  test("invalid details are reported by field and nothing is saved", async () => {
    const error: AppError = await createProduct(
      admin,
      product({
        slug: "Not Valid",
        name: " ",
        variants: [
          { name: "Small", sku: "A", priceCents: 0 },
          { name: "small", sku: "a", priceCents: 10.5 },
        ],
      }),
    ).catch((reason) => reason);
    expect(error.code).toBe("INVALID");
    expect(Object.keys(error.fields).sort()).toEqual([
      "name",
      "slug",
      "variants.0.priceCents",
      "variants.1.priceCents",
    ]);
    expect(await db.product.count()).toBe(0);
  });

  test("repeated sizes and a product with no active size are refused", async () => {
    await expect(
      createProduct(admin, product({ variants: [{ name: "S", sku: "A", priceCents: 1 }, { name: "s", sku: "a", priceCents: 1 }] })),
    ).rejects.toMatchObject({ fields: { "variants.1.name": expect.any(String), "variants.1.sku": expect.any(String) } });
    await expect(
      createProduct(admin, product({ variants: [{ name: "S", sku: "A", priceCents: 1, isActive: false }] })),
    ).rejects.toMatchObject({ fields: { variants: expect.any(String) } });
  });

  test("a web address or SKU already in use names the field", async () => {
    await createProduct(admin, product());
    await expect(createProduct(admin, product({ variants: [{ name: "S", sku: "NEW", priceCents: 1 }] }))).rejects.toMatchObject({
      code: "CONFLICT",
      fields: { slug: expect.any(String) },
    });
    await expect(createProduct(admin, product({ slug: "other" }))).rejects.toMatchObject({
      code: "CONFLICT",
      fields: { sku: expect.any(String) },
    });
    expect(await db.product.count()).toBe(1);
  });

  test("editing can swap size names, add a size and remove an unsold one", async () => {
    const id = await createProduct(admin, product({ variants: [
      { name: "Small", sku: "S", priceCents: 1000 },
      { name: "Large", sku: "L", priceCents: 2000 },
      { name: "Trial", sku: "T", priceCents: 500 },
    ] }));
    const [small, large] = await variantsOf(id);
    await updateProduct(admin, id, product({ variants: [
      { id: small!.id, name: "Large", sku: "L", priceCents: 1100 },
      { id: large!.id, name: "Small", sku: "S", priceCents: 2000 },
      { name: "Family", sku: "F", priceCents: 4000 },
    ] }));
    expect((await variantsOf(id)).map(({ name, sku, priceCents }) => [name, sku, priceCents])).toEqual([
      ["Large", "L", 1100],
      ["Small", "S", 2000],
      ["Family", "F", 4000],
    ]);
  });

  test("sizes from another product are refused", async () => {
    const first = await createProduct(admin, product());
    const second = await createProduct(admin, product({ slug: "two", variants: [{ name: "S", sku: "TWO", priceCents: 1 }] }));
    const foreign = await firstVariant(first);
    await expect(
      updateProduct(admin, second, product({ slug: "two", variants: [{ id: foreign.id, name: "S", sku: "TWO", priceCents: 1 }] })),
    ).rejects.toMatchObject({ code: "INVALID" });
    expect((await firstVariant(first)).priceCents).toBe(1500);
  });

  test("a sold product cannot be deleted, and its removed sizes are only retired", async () => {
    const id = await createProduct(admin, product());
    const [small, large] = await variantsOf(id);
    await sell(small!.id);

    await expect(deleteProduct(admin, id)).rejects.toMatchObject({ code: "CONFLICT" });
    await updateProduct(admin, id, product({ variants: [{ id: large!.id, name: "Large", sku: "CLAY-L", priceCents: 2500 }] }));
    expect(await db.productVariant.findUnique({ where: { id: small!.id } })).toMatchObject({ isActive: false });
    expect((await getProduct("clay"))?.variants).toHaveLength(1);

    await archiveProduct(admin, id);
    expect(await getProduct("clay")).toBeNull();
    expect(await db.orderItem.count()).toBe(1);
  });

  test("an unsold product can be deleted, and the audit log remembers it", async () => {
    const id = await createProduct(admin, product());
    await deleteProduct(admin, id);
    expect(await db.product.count()).toBe(0);
    expect(await db.auditLog.findFirst({ where: { action: "product.delete" } })).toMatchObject({
      actorId: admin.id,
      entityId: id,
      details: { name: "Clay" },
    });
  });
});

describe("categories", () => {
  test("a category with products cannot be deleted", async () => {
    const id = await createProduct(admin, product());
    await expect(deleteCategory(admin, categoryId)).rejects.toMatchObject({ code: "CONFLICT" });
    await deleteProduct(admin, id);
    await deleteCategory(admin, categoryId);
    expect(await db.category.count()).toBe(0);
  });

  test("changing a missing category says so", async () => {
    await expect(updateCategory(admin, "missing", { slug: "x", name: "X" })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("stock", () => {
  test("changes are recorded, and the history always adds up", async () => {
    const { id: variantId } = await firstVariant(await createProduct(admin, product()));
    expect(await adjustStock(admin, { variantId, delta: 20, reason: "RESTOCK" })).toBe(20);
    expect(await adjustStock(admin, { variantId, delta: -3, reason: "DAMAGE", note: "Broken jars" })).toBe(17);
    const history = await db.inventoryMovement.aggregate({ where: { variantId }, _sum: { delta: true } });
    expect(history._sum.delta).toBe(17);
  });

  test("reserved units cannot be removed", async () => {
    const { id: variantId } = await firstVariant(await createProduct(admin, product()));
    await adjustStock(admin, { variantId, delta: 5, reason: "RESTOCK" });
    await db.inventory.update({ where: { variantId }, data: { reserved: 4 } });
    await expect(adjustStock(admin, { variantId, delta: -2, reason: "CORRECTION" })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await adjustStock(admin, { variantId, delta: -1, reason: "CORRECTION" })).toBe(4);
  });

  test("simultaneous removals never go below zero", async () => {
    const { id: variantId } = await firstVariant(await createProduct(admin, product()));
    await adjustStock(admin, { variantId, delta: 5, reason: "RESTOCK" });
    const results = await Promise.allSettled(
      Array.from({ length: 12 }, () => adjustStock(admin, { variantId, delta: -1, reason: "DAMAGE" })),
    );
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(5);
    expect(await db.inventory.findUnique({ where: { variantId } })).toMatchObject({ onHand: 0 });
    expect(await db.inventoryMovement.count({ where: { variantId, reason: "DAMAGE" } })).toBe(5);
  });

  test.each([
    [0, "CORRECTION"],
    [-1, "RESTOCK"],
    [1, "DAMAGE"],
    [1.5, "CORRECTION"],
  ] as const)("a change of %d for %s is refused", async (delta, reason) => {
    await expect(adjustStock(admin, { variantId: "any", delta, reason })).rejects.toMatchObject({
      code: "INVALID",
      fields: { delta: expect.any(String) },
    });
  });
});

test("the database itself refuses impossible values", async () => {
  const { id: variantId } = await firstVariant(await createProduct(admin, product()));
  await expect(db.inventory.update({ where: { variantId }, data: { reserved: 1 } })).rejects.toThrow(/Inventory_stock_valid/);
  await expect(db.productVariant.update({ where: { id: variantId }, data: { priceCents: -1 } })).rejects.toThrow(/price_positive/);
  await expect(db.cart.create({ data: {} })).rejects.toThrow(/Cart_has_owner/);
  await expect(db.coupon.create({ data: { code: "lower", type: "PERCENT", percentOff: 10 } })).rejects.toThrow(/upper_case/);
  await expect(db.coupon.create({ data: { code: "BOTH", type: "PERCENT", percentOff: 10, amountOffCents: 5 } })).rejects.toThrow(/value_matches_type/);
  await expect(db.coupon.create({ data: { code: "NONE", type: "PERCENT" } })).rejects.toThrow(/value_matches_type/);
});
