import "server-only";
import type { ReviewStatus } from "@/generated/prisma/client";
import type { ReviewInput } from "@/lib/review-input";
import { requireAdmin, type Actor } from "@/server/auth/actor";
import { audit, pageOf, pagesFor, save } from "@/server/change";
import { db } from "@/server/db";
import { AppError } from "@/server/errors";

/** Only customers who bought a product can review it, once, and nothing appears before the shop has read it. */

const shownAtOnce = 20;
const perPage = 25;

/** "Sara Benali" becomes "Sara B.", because reviews are public. */
function publicName(name: string): string {
  const [first = "", ...rest] = name.trim().split(/\s+/);
  const initial = [...(rest.at(-1) ?? "")][0];
  return initial ? `${first} ${initial.toUpperCase()}.` : first;
}

export async function listProductReviews(slug: string) {
  const where = { product: { slug }, status: "APPROVED" } as const;
  const [reviews, summary] = await Promise.all([
    db.review.findMany({
      where,
      include: { user: { select: { name: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: shownAtOnce,
    }),
    db.review.aggregate({ where, _avg: { rating: true }, _count: true }),
  ]);
  return {
    reviews: reviews.map(({ id, rating, title, body, createdAt, user }) => ({
      id,
      rating,
      title,
      body,
      createdAt,
      name: publicName(user.name),
    })),
    average: summary._avg.rating,
    count: summary._count,
  };
}

/** What a customer may do on a product's page. */
export async function reviewState(userId: string, slug: string): Promise<"can-review" | "waiting" | "done" | "not-bought"> {
  const review = await db.review.findFirst({ where: { userId, product: { slug } }, select: { status: true } });
  if (review) return review.status === "PENDING" ? "waiting" : "done";
  return (await hasBought(userId, slug)) ? "can-review" : "not-bought";
}

const hasBought = async (userId: string, slug: string) =>
  (await db.order.count({
    where: { userId, status: { not: "CANCELLED" }, items: { some: { variant: { product: { slug } } } } },
  })) > 0;

export async function addReview(userId: string, slug: string, input: ReviewInput): Promise<void> {
  const product = await db.product.findUnique({ where: { slug, status: "ACTIVE" }, select: { id: true } });
  if (!product) throw new AppError("NOT_FOUND", "That product is no longer in the shop.");
  if (!(await hasBought(userId, slug))) throw new AppError("FORBIDDEN", "Only customers who bought this can review it.");
  const { count } = await db.review.createMany({
    data: { ...input, userId, productId: product.id },
    skipDuplicates: true,
  });
  if (!count) throw new AppError("CONFLICT", "You’ve already reviewed this product.");
}

// ---------------------------------------------------------------- For administrators

export async function listReviews(actor: Actor | null, { status, page }: { status: ReviewStatus; page: number }) {
  requireAdmin(actor);
  const [reviews, count] = await Promise.all([
    db.review.findMany({
      where: { status },
      include: { user: { select: { id: true, name: true } }, product: { select: { id: true, name: true } } },
      orderBy: [{ createdAt: status === "PENDING" ? "asc" : "desc" }, { id: "asc" }],
      ...pageOf(page, perPage),
    }),
    db.review.count({ where: { status } }),
  ]);
  return { reviews, pageCount: pagesFor(count, perPage) };
}

export async function decideReview(actor: Actor | null, id: string, status: "APPROVED" | "REJECTED"): Promise<void> {
  requireAdmin(actor);
  await save(async (tx) => {
    await tx.review.update({ where: { id }, data: { status } });
    await audit(tx, actor, status === "APPROVED" ? "review.approve" : "review.reject", "Review", id);
  });
}

export async function deleteReview(actor: Actor | null, id: string): Promise<void> {
  requireAdmin(actor);
  await save(async (tx) => {
    const { productId, rating } = await tx.review.delete({ where: { id } });
    await audit(tx, actor, "review.delete", "Review", id, { productId, rating });
  });
}
