import "server-only";
import type { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import type { addressInput } from "@/lib/account-input";
import { db } from "@/server/db";
import { AppError } from "@/server/errors";

/** Saved delivery addresses. Every query includes the owner, so an id from someone else finds nothing. */

export const maxAddresses = 10;

const fields = {
  id: true,
  fullName: true,
  line1: true,
  line2: true,
  city: true,
  region: true,
  postalCode: true,
  phone: true,
  isDefault: true,
} satisfies Prisma.AddressSelect;

export type SavedAddress = Prisma.AddressGetPayload<{ select: typeof fields }>;

const notFound = () => new AppError("NOT_FOUND", "That address is no longer saved.");

/** One change at a time per customer, so there is always exactly one default. */
async function change(userId: string, work: (tx: Prisma.TransactionClient) => Promise<void>) {
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
    await work(tx);
  });
}

export function listAddresses(userId: string): Promise<SavedAddress[]> {
  return db.address.findMany({
    where: { userId },
    select: fields,
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }, { id: "asc" }],
  });
}

export function getAddress(userId: string, id: string): Promise<SavedAddress | null> {
  return db.address.findFirst({ where: { id, userId }, select: fields });
}

/** The first address becomes the default. */
export async function createAddress(userId: string, input: z.output<typeof addressInput>): Promise<void> {
  await change(userId, async (tx) => {
    const count = await tx.address.count({ where: { userId } });
    if (count >= maxAddresses) {
      throw new AppError("CONFLICT", `You can save up to ${maxAddresses} addresses. Please remove one first.`);
    }
    await tx.address.create({ data: { ...input, userId, countryCode: "CA", isDefault: count === 0 } });
  });
}

export async function updateAddress(userId: string, id: string, input: z.output<typeof addressInput>): Promise<void> {
  const { count } = await db.address.updateMany({ where: { id, userId }, data: input });
  if (!count) throw notFound();
}

export async function setDefaultAddress(userId: string, id: string): Promise<void> {
  await change(userId, async (tx) => {
    if (!(await tx.address.count({ where: { id, userId } }))) throw notFound();
    await tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
    await tx.address.updateMany({ where: { id, userId }, data: { isDefault: true } });
  });
}

/** Removing the default passes it to the oldest address left. */
export async function removeAddress(userId: string, id: string): Promise<void> {
  await change(userId, async (tx) => {
    await tx.address.deleteMany({ where: { id, userId } });
    if (await tx.address.count({ where: { userId, isDefault: true } })) return;
    const next = await tx.address.findFirst({ where: { userId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
    if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
  });
}
