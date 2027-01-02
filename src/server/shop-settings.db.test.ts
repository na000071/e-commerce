import { afterAll, beforeEach, describe, expect, test } from "vitest";
import sharp from "sharp";
import { GET as getImage } from "@/app/images/[id]/route";
import type { CouponInput } from "@/lib/coupon-input";
import type { ShippingZoneInput } from "@/lib/shipping-input";
import type { Actor } from "@/server/auth/actor";
import { deleteCoupon, listCoupons, saveCoupon } from "@/server/cart/manage-coupons";
import { listAllProducts, listStock } from "@/server/catalog/browse-catalog";
import { getProduct } from "@/server/catalog/catalog";
import { setLowStockThreshold } from "@/server/catalog/manage-catalog";
import { addProductImage, describeImage, makeMainImage, removeProductImage } from "@/server/catalog/product-images";
import { listActivity } from "@/server/change";
import { db } from "@/server/db";
import { deleteZone, getZone, listZones, saveZone } from "@/server/shipping/manage-shipping";
import { quoteShipping } from "@/server/shipping/shipping";
import { seedSampleCatalog } from "../../prisma/sample-catalog";
import { eraseEverything } from "../../tests/support/database";

let admin: Actor;
let customer: Actor;

beforeEach(async () => {
  await eraseEverything(db);
  await seedSampleCatalog(db);
  admin = await db.user.create({ data: { name: "Admin", email: "admin@example.com", role: "ADMIN" } });
  customer = await db.user.create({ data: { name: "Customer", email: "customer@example.com" } });
});
afterAll(() => db.$disconnect());

const coupon = (changes: Partial<CouponInput> = {}): CouponInput => ({
  code: "spring",
  type: "PERCENT",
  percentOff: 15,
  amountOffCents: null,
  firstDay: null,
  lastDay: null,
  maxRedemptions: null,
  maxPerCustomer: null,
  isActive: true,
  ...changes,
});
const rate = { name: "Standard", priceCents: 950, freeOverCents: 7500, minDays: 3, maxDays: 7, isActive: true };
const zone = (changes: Partial<ShippingZoneInput> = {}): ShippingZoneInput => ({ name: "Canada", regions: [], rates: [rate], ...changes });
const photo = (width = 900, height = 1200) =>
  sharp({ create: { width, height, channels: 3, background: "#b66f50" } })
    .withExif({ IFD0: { Copyright: "secret place" } })
    .jpeg()
    .toBuffer();
const soap = () => db.product.findUniqueOrThrow({ where: { slug: "black-soap" } });

test("customers and guests can change none of these", async () => {
  const { id } = await soap();
  for (const actor of [customer, null]) {
    const attempts = [
      () => saveCoupon(actor, null, coupon()),
      () => deleteCoupon(actor, "any"),
      () => listCoupons(actor),
      () => saveZone(actor, null, zone()),
      () => deleteZone(actor, "any"),
      () => getZone(actor, "any"),
      () => listZones(actor),
      async () => addProductImage(actor, id, { alt: "Soap", file: await photo() }),
      () => makeMainImage(actor, "any"),
      () => describeImage(actor, "any", "Soap"),
      () => removeProductImage(actor, "any"),
      () => setLowStockThreshold(actor, { variantId: "any", lowStockThreshold: 1 }),
      () => listAllProducts(actor, { search: "", page: 1 }),
      () => listStock(actor),
      () => listActivity(actor, 1),
    ];
    for (const attempt of attempts) await expect(attempt()).rejects.toMatchObject({ code: "FORBIDDEN" });
  }
  expect(await db.auditLog.count()).toBe(0);
});

describe("discount codes", () => {
  test("whole days in Toronto, upper case, and one value for the kind chosen", async () => {
    const id = await saveCoupon(admin, null, coupon({ amountOffCents: 500, firstDay: "2027-03-01", lastDay: "2027-03-14" }));
    expect(await db.coupon.findUnique({ where: { id } })).toMatchObject({
      code: "SPRING",
      percentOff: 15,
      amountOffCents: null,
      startsAt: new Date("2027-03-01T05:00:00Z"),
      endsAt: new Date("2027-03-15T04:00:00Z"),
    });
    await saveCoupon(admin, id, coupon({ type: "FIXED_AMOUNT", amountOffCents: 500, firstDay: "2027-03-01", lastDay: "2027-03-01" }));
    expect(await db.coupon.findUnique({ where: { id } })).toMatchObject({ percentOff: null, amountOffCents: 500 });
    await expect(saveCoupon(admin, null, coupon())).rejects.toMatchObject({ fields: { code: expect.any(String) } });
  });

  test.each<[string, Partial<CouponInput>]>([
    ["percentOff", { percentOff: null }],
    ["percentOff", { percentOff: 101 }],
    ["amountOffCents", { type: "FIXED_AMOUNT" }],
    ["lastDay", { firstDay: "2027-03-02", lastDay: "2027-03-01" }],
    ["firstDay", { firstDay: "2027-13-40" }],
    ["maxRedemptions", { maxRedemptions: 0 }],
    ["code", { code: "a b" }],
  ])("explains a wrong %s", async (field, changes) => {
    await expect(saveCoupon(admin, null, coupon(changes))).rejects.toMatchObject({ fields: { [field]: expect.any(String) } });
  });

  test("used codes are kept, and their limit cannot drop below their uses", async () => {
    const id = await saveCoupon(admin, null, coupon());
    await db.coupon.update({ where: { id }, data: { redemptionCount: 3 } });
    await expect(saveCoupon(admin, id, coupon({ maxRedemptions: 2 }))).rejects.toMatchObject({ code: "CONFLICT" });
    await saveCoupon(admin, id, coupon({ maxRedemptions: 3, isActive: false }));
    const amounts = { email: "a@example.com", subtotalCents: 1, shippingCents: 0, snapshot: {}, expiresAt: new Date() };
    await db.checkoutAttempt.create({ data: { ...amounts, couponId: id } });
    await expect(deleteCoupon(admin, id)).rejects.toMatchObject({ code: "CONFLICT" });
    await db.checkoutAttempt.deleteMany();
    await deleteCoupon(admin, id);
    expect(await db.coupon.count()).toBe(0);
  });
});

describe("delivery", () => {
  test("areas never overlap, and provinces without delivery are pointed out", async () => {
    const quebec = await saveZone(admin, null, zone({ name: "Quebec", regions: ["QC"] }));
    expect((await listZones(admin)).withoutDelivery).toHaveLength(12);
    await expect(saveZone(admin, null, zone({ regions: ["ON", "QC"] }))).rejects.toMatchObject({ fields: { regions: expect.stringContaining("Quebec") } });
    await saveZone(admin, null, zone());
    await expect(saveZone(admin, null, zone({ name: "Again" }))).rejects.toMatchObject({ code: "CONFLICT" });
    expect((await listZones(admin)).withoutDelivery).toEqual([]);
    await saveZone(admin, quebec, zone({ name: "Quebec", regions: ["QC"], rates: [{ ...rate, isActive: false }] }));
    expect((await listZones(admin)).withoutDelivery.map(({ code }) => code)).toEqual(["QC"]);
    expect(await quoteShipping("CA", "QC", 1000)).toEqual([]);
  });

  test("methods keep their identity, and another area's method cannot be changed", async () => {
    const first = await saveZone(admin, null, zone());
    const second = await saveZone(admin, null, zone({ name: "Quebec", regions: ["QC"] }));
    const [kept] = (await getZone(admin, first))?.rates ?? [];
    const [other] = (await getZone(admin, second))?.rates ?? [];
    await saveZone(admin, first, zone({ rates: [{ ...rate, id: kept?.id, priceCents: 0 }, { ...rate, name: "Express" }] }));
    expect((await getZone(admin, first))?.rates).toMatchObject([{ id: kept?.id, priceCents: 0 }, { name: "Express" }]);
    await expect(saveZone(admin, first, zone({ rates: [{ ...rate, id: other?.id, priceCents: 1 }] }))).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await getZone(admin, second))?.rates).toMatchObject([{ priceCents: 950 }]);
    expect((await getZone(admin, first))?.rates).toHaveLength(2);
    await expect(saveZone(admin, first, zone({ rates: [{ ...rate, minDays: 9 }] }))).rejects.toMatchObject({ fields: { "rates.0.maxDays": expect.any(String) } });
  });
});

describe("pictures", () => {
  const read = (id: string) => getImage(new Request("http://shop/images/x"), { params: Promise.resolve({ id }) });

  test("are redrawn without hidden details, and served with safe headers", async () => {
    const { id } = await soap();
    await addProductImage(admin, id, { alt: "Soap on a tile", file: await photo(3000, 4000) });
    const image = await db.productImage.findFirstOrThrow({ where: { productId: id } });
    expect((await getProduct("black-soap"))?.images).toEqual([{ src: `/images/${image.id}`, alt: "Soap on a tile" }]);
    const reply = await read(image.id);
    expect(reply.headers.get("content-type")).toBe("image/webp");
    expect(reply.headers.get("x-content-type-options")).toBe("nosniff");
    const details = await sharp(await reply.arrayBuffer()).metadata();
    expect(details).toMatchObject({ format: "webp", width: 1500, height: 2000 });
    expect(details.exif).toBeUndefined();
    expect((await read("missing")).status).toBe(404);
  });

  test("files that are not photographs are refused", async () => {
    const { id } = await soap();
    const script = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>';
    for (const file of [Buffer.from(script), Buffer.from("not a picture"), Buffer.alloc(0), Buffer.alloc(4_000_001)]) {
      await expect(addProductImage(admin, id, { alt: "Soap", file })).rejects.toMatchObject({ fields: { file: expect.any(String) } });
    }
    await expect(addProductImage(admin, id, { alt: " ", file: await photo() })).rejects.toMatchObject({ fields: { alt: expect.any(String) } });
    await expect(addProductImage(admin, "missing", { alt: "Soap", file: await photo() })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await db.productImage.count()).toBe(0);
  });

  test("keep their order, and stop at eight even when added at once", async () => {
    const { id } = await soap();
    const file = await photo(90, 120);
    const added = await Promise.allSettled(Array.from({ length: 9 }, (_, index) => addProductImage(admin, id, { alt: `Picture ${index}`, file })));
    expect(added.filter(({ status }) => status === "fulfilled")).toHaveLength(8);
    const images = await db.productImage.findMany({ where: { productId: id }, orderBy: { position: "asc" } });
    expect(images.map(({ position }) => position)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    const [first, second, third] = images;
    await makeMainImage(admin, third?.id ?? "");
    await removeProductImage(admin, first?.id ?? "");
    const now = await db.productImage.findMany({ where: { productId: id }, orderBy: { position: "asc" } });
    expect(now.slice(0, 2).map((image) => image.id)).toEqual([third?.id, second?.id]);
    expect(await db.productImageFile.count()).toBe(7);
  });
});

test("lists find drafts and low stock, and every change is recorded", async () => {
  await db.product.update({ where: { slug: "black-soap" }, data: { status: "DRAFT" } });
  const { products } = await listAllProducts(admin, { search: "black", status: "DRAFT", page: 1 });
  expect(products).toHaveLength(1);
  const variant = products[0]?.variants[0];
  await setLowStockThreshold(admin, { variantId: variant?.id ?? "", lowStockThreshold: 9_999 });
  expect((await listStock(admin, true)).map(({ id }) => id)).toContain(variant?.id);
  const { entries } = await listActivity(admin, 1);
  expect(entries).toMatchObject([{ action: "stock.threshold", actor: { name: "Admin" } }]);
});
