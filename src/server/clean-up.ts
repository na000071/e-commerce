import "server-only";
import { settleExpiredCheckouts } from "./checkout/checkout";
import { isCheckoutOpen } from "./checkout/stripe";
import { db } from "./db";

/** Unpaid checkouts hold a name and address, so they are not kept longer than they are useful. */
const keepUnpaidCheckoutsDays = 30;

/** Regular housekeeping, started by the host's scheduler. Safe to run at any time. */
export async function cleanUp() {
  const now = new Date();
  const expired = { where: { expiresAt: { lt: now } } };
  const oldest = new Date(now.getTime() - keepUnpaidCheckoutsDays * 24 * 60 * 60 * 1000);

  const settledCheckouts = isCheckoutOpen ? await settleExpiredCheckouts() : 0;
  const [unpaidCheckouts, carts, sessions, verifications, rateLimits] = await Promise.all([
    db.checkoutAttempt.deleteMany({
      where: { status: { in: ["EXPIRED", "CANCELLED"] }, updatedAt: { lt: oldest } },
    }),
    db.cart.deleteMany(expired),
    db.session.deleteMany(expired),
    db.verification.deleteMany(expired),
    db.rateLimit.deleteMany({ where: { resetsAt: { lt: now } } }),
  ]);
  return {
    settledCheckouts,
    unpaidCheckouts: unpaidCheckouts.count,
    carts: carts.count,
    sessions: sessions.count,
    verifications: verifications.count,
    rateLimits: rateLimits.count,
  };
}
