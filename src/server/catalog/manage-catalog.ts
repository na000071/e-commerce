import "server-only";
import { Prisma } from "@/generated/prisma/client";
import {
  categoryInput,
  productInput,
  stockAdjustmentInput,
  type CategoryInput,
  type ProductInput,
  type StockAdjustmentInput,
} from "@/lib/catalog-input";
import { toSearchText } from "@/lib/search-text";
import { requireAdmin, type Actor } from "@/server/auth/actor";
import { db } from "@/server/db";
import { AppError } from "@/server/errors";
import { parseInput } from "@/server/validation";

/**
 * Catalogue changes for administrators. Each function checks the role, validates its input,
 * and saves the change together with its audit entry, so neither exists without the other.
 */

type Transaction = Prisma.TransactionClient;

function audit(
  tx: Transaction,
  actor: Actor,
  action: string,
  entityType: string,
  entityId: string,
  details?: Prisma.InputJsonObject,
) {
  return tx.auditLog.create({ data: { actorId: actor.id, action, entityType, entityId, details } });
}

/** Turns database refusals into messages an administrator can act on. */
async function save<Result>(work: (tx: Transaction) => Promise<Result>): Promise<Result> {
  try {
    return await db.$transaction(work);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        const detail = JSON.stringify(error.meta ?? {});
        const field = ["slug", "sku", "name"].find((candidate) => detail.includes(candidate));
        const message = `That ${field ?? "value"} is already in use.`;
        throw new AppError("CONFLICT", message, field ? { [field]: message } : {});
      }
      if (error.code === "P2003") {
        throw new AppError("CONFLICT", "This is still used by other records, so it cannot be changed.");
      }
      if (error.code === "P2025") throw new AppError("NOT_FOUND", "That item no longer exists.");
    }
    throw error;
  }
}

// ---------------------------------------------------------------- Categories

export async function createCategory(actor: Actor | null, input: CategoryInput): Promise<string> {
  requireAdmin(actor);
  const data = parseInput(categoryInput, input);
  return save(async (tx) => {
    const { id } = await tx.category.create({ data: { ...data, searchText: toSearchText(data.name) } });
    await audit(tx, actor, "category.create", "Category", id, { name: data.name });
    return id;
  });
}

export async function updateCategory(actor: Actor | null, id: string, input: CategoryInput) {
  requireAdmin(actor);
  const data = parseInput(categoryInput, input);
  await save(async (tx) => {
    await tx.category.update({ where: { id }, data: { ...data, searchText: toSearchText(data.name) } });
    await audit(tx, actor, "category.update", "Category", id, { name: data.name });
  });
}

export async function deleteCategory(actor: Actor | null, id: string) {
  requireAdmin(actor);
  await save(async (tx) => {
    if (await tx.product.count({ where: { categoryId: id } })) {
      throw new AppError("CONFLICT", "Move this category's products to another category first.");
    }
    const { name } = await tx.category.delete({ where: { id } });
    await audit(tx, actor, "category.delete", "Category", id, { name });
  });
}

// ---------------------------------------------------------------- Products

async function requireCategory(tx: Transaction, id: string) {
  if (!(await tx.category.count({ where: { id } }))) {
    throw new AppError("INVALID", "Some details need correcting.", { categoryId: "Choose a category." });
  }
}

/** New sizes start with no stock. Add units with adjustStock so they are recorded. */
export async function createProduct(actor: Actor | null, input: ProductInput): Promise<string> {
  requireAdmin(actor);
  const { variants, ...data } = parseInput(productInput, input);
  return save(async (tx) => {
    await requireCategory(tx, data.categoryId);
    const { id } = await tx.product.create({
      data: {
        ...data,
        searchText: toSearchText(data.name),
        variants: {
          create: variants.map(({ name, sku, priceCents, weightGrams, isActive }, position) => ({
            name,
            sku,
            priceCents,
            weightGrams,
            isActive,
            position,
            inventory: { create: {} },
          })),
        },
      },
    });
    await audit(tx, actor, "product.create", "Product", id, { name: data.name, status: data.status });
    return id;
  });
}

/** Replaces the product's details. Sizes missing from the input are deleted, or retired if sold. */
export async function updateProduct(actor: Actor | null, id: string, input: ProductInput) {
  requireAdmin(actor);
  const { variants, ...data } = parseInput(productInput, input);
  await save(async (tx) => {
    await requireCategory(tx, data.categoryId);
    const before = await tx.product.findUnique({ where: { id }, include: { variants: true } });
    if (!before) throw new AppError("NOT_FOUND", "That product no longer exists.");

    const existing = new Map(before.variants.map((variant) => [variant.id, variant]));
    const keptIds = variants.flatMap((variant) => variant.id ?? []);
    if (keptIds.some((variantId) => !existing.has(variantId)) || new Set(keptIds).size < keptIds.length) {
      throw new AppError("INVALID", "One of the sizes does not belong to this product.");
    }

    await tx.product.update({ where: { id }, data: { ...data, searchText: toSearchText(data.name) } });

    const removed = { productId: id, id: { notIn: keptIds } };
    const unused = { orderItems: { none: {} }, reservations: { none: {} } };
    await tx.productVariant.deleteMany({ where: { ...removed, ...unused } });
    await tx.productVariant.updateMany({ where: removed, data: { isActive: false } });

    // Two sizes may swap names or SKUs, so free the old values before setting the new ones.
    for (const variantId of keptIds) {
      await tx.productVariant.update({
        where: { id: variantId },
        data: { name: `~${variantId}`, sku: `~${variantId}` },
      });
    }
    for (const [position, { id: variantId, ...variant }] of variants.entries()) {
      if (variantId) {
        await tx.productVariant.update({ where: { id: variantId }, data: { ...variant, position } });
      } else {
        await tx.productVariant.create({
          data: { ...variant, position, productId: id, inventory: { create: {} } },
        });
      }
    }

    await audit(tx, actor, "product.update", "Product", id, {
      status: { from: before.status, to: data.status },
      prices: variants.map(({ id: variantId, sku, priceCents }) => ({
        sku,
        from: (variantId && existing.get(variantId)?.priceCents) || null,
        to: priceCents,
      })),
    });
  });
}

/** Hides a product from the shop but keeps it for order history. */
export async function archiveProduct(actor: Actor | null, id: string) {
  requireAdmin(actor);
  await save(async (tx) => {
    const { name } = await tx.product.update({ where: { id }, data: { status: "ARCHIVED" } });
    await audit(tx, actor, "product.archive", "Product", id, { name });
  });
}

/** Permanently deletes a product that was never ordered. Ordered products can only be archived. */
export async function deleteProduct(actor: Actor | null, id: string) {
  requireAdmin(actor);
  await save(async (tx) => {
    const used = { OR: [{ orderItems: { some: {} } }, { reservations: { some: {} } }] };
    if (await tx.productVariant.count({ where: { productId: id, ...used } })) {
      throw new AppError("CONFLICT", "This product has been ordered. Archive it instead.");
    }
    const { name } = await tx.product.delete({ where: { id } });
    await audit(tx, actor, "product.delete", "Product", id, { name });
  });
}

// ---------------------------------------------------------------- Stock

/** Adds or removes units and records why. Returns the new number on hand. */
export async function adjustStock(actor: Actor | null, input: StockAdjustmentInput): Promise<number> {
  requireAdmin(actor);
  const { variantId, delta, reason, note } = parseInput(stockAdjustmentInput, input);
  return save(async (tx) => {
    // One conditional statement, so simultaneous changes cannot take stock below what is reserved.
    const [updated] = await tx.$queryRaw<{ onHand: number }[]>`
      UPDATE "Inventory"
      SET "onHand" = "onHand" + ${delta}, "updatedAt" = now() AT TIME ZONE 'UTC'
      WHERE "variantId" = ${variantId} AND "onHand" + ${delta} >= "reserved"
      RETURNING "onHand"`;
    if (!updated) {
      if (!(await tx.inventory.count({ where: { variantId } }))) {
        throw new AppError("NOT_FOUND", "That size no longer exists.");
      }
      throw new AppError("CONFLICT", "There are not enough unreserved units to remove.");
    }
    await tx.inventoryMovement.create({ data: { variantId, delta, reason, note, actorId: actor.id } });
    await audit(tx, actor, "stock.adjust", "ProductVariant", variantId, {
      delta,
      reason,
      onHand: updated.onHand,
    });
    return updated.onHand;
  });
}
