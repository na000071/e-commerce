import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { requireAdmin, type Actor } from "@/server/auth/actor";
import { db } from "@/server/db";
import { AppError } from "@/server/errors";

export type Transaction = Prisma.TransactionClient;

/** Records who changed what. Call it in the same transaction as the change. */
export function audit(
  tx: Transaction,
  actor: Actor,
  action: string,
  entityType: string,
  entityId: string,
  details?: Prisma.InputJsonObject,
) {
  return tx.auditLog.create({ data: { actorId: actor.id, action, entityType, entityId, details } });
}

const uniqueFields = ["slug", "sku", "name", "code"];

/** Rules are named after their table and columns, such as Coupon_code_key. */
function takenField(meta: unknown): string | undefined {
  const rule = JSON.stringify(meta ?? {}).match(/"index":"([^"]*)_key"/)?.[1]?.split("_") ?? [];
  return uniqueFields.find((field) => rule.includes(field));
}

/** Saves everything or nothing, and turns database refusals into messages an administrator can act on. */
export async function save<Result>(work: (tx: Transaction) => Promise<Result>): Promise<Result> {
  try {
    return await db.$transaction(work);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        const field = takenField(error.meta);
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

/** Finds text anywhere, in any case. Prisma leaves % and _ as wildcards, so they are switched off here. */
export const containing = (search: string) =>
  ({ contains: search.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" }) as const;

/** Rows to skip and take for one page of a list. */
export const pageOf = (page: number, size: number) => ({ skip: (page - 1) * size, take: size });
export const pagesFor = (count: number, size: number) => Math.max(1, Math.ceil(count / size));

const entriesPerPage = 50;

export async function listActivity(actor: Actor | null, page: number) {
  requireAdmin(actor);
  const [entries, count] = await Promise.all([
    db.auditLog.findMany({
      include: { actor: { select: { name: true, email: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...pageOf(page, entriesPerPage),
    }),
    db.auditLog.count(),
  ]);
  return { entries, pageCount: pagesFor(count, entriesPerPage) };
}
