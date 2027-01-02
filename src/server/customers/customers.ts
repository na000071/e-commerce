import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { requireAdmin, type Actor } from "@/server/auth/actor";
import { containing, pageOf, pagesFor } from "@/server/change";
import { db } from "@/server/db";

/** Customer details for administrators. Passwords, sessions and sign-in codes are never read here. */

const perPage = 25;
const shown = { id: true, name: true, email: true, emailVerified: true, role: true, createdAt: true } satisfies Prisma.UserSelect;

export async function listCustomers(actor: Actor | null, { search, page }: { search: string; page: number }) {
  requireAdmin(actor);
  const contains = containing(search);
  const where: Prisma.UserWhereInput = search ? { OR: [{ name: contains }, { email: contains }] } : {};
  const [customers, count] = await Promise.all([
    db.user.findMany({
      where,
      select: { ...shown, _count: { select: { orders: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...pageOf(page, perPage),
    }),
    db.user.count({ where }),
  ]);
  return { customers, pageCount: pagesFor(count, perPage) };
}

export async function getCustomer(actor: Actor | null, id: string) {
  requireAdmin(actor);
  const [customer, totals] = await Promise.all([
    db.user.findUnique({
      where: { id },
      select: {
        ...shown,
        addresses: { orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] },
        orders: {
          select: { number: true, status: true, createdAt: true, totalCents: true },
          orderBy: { number: "desc" },
          take: 50,
        },
      },
    }),
    db.order.aggregate({ where: { userId: id }, _count: true, _sum: { totalCents: true } }),
  ]);
  return customer && { ...customer, orderCount: totals._count, paidCents: totals._sum.totalCents ?? 0 };
}
