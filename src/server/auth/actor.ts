import type { UserRole } from "@/generated/prisma/enums";
import { AppError } from "@/server/errors";

/** The signed-in person on whose behalf the server is acting. Milestone 6 builds it from the session. */
export type Actor = { id: string; role: UserRole };

/** Called inside every admin service, so a forgotten check on a page cannot expose it. */
export function requireAdmin(actor: Actor | null): asserts actor is Actor {
  if (actor?.role !== "ADMIN") throw new AppError("FORBIDDEN", "Administrator access is required.");
}
