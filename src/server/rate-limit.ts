import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { db } from "./db";
import { AppError } from "./errors";

/**
 * Identifies the visitor's network address without storing it in readable form.
 * The host (Vercel) sets x-forwarded-for itself, so visitors cannot fake it there.
 */
export async function clientKey(): Promise<string> {
  return privateKey((await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown");
}

/** Turns an address or email into a key that does not reveal it. */
export function privateKey(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 32);
}

/** Counts one attempt and refuses it once there are more than `limit` in the time window. */
export async function enforceRateLimit(key: string, limit: number, windowSeconds: number) {
  const [row] = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" AS r ("key", "count", "resetsAt")
    VALUES (${key}, 1, now() AT TIME ZONE 'UTC' + make_interval(secs => ${windowSeconds}::int))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN r."resetsAt" <= now() AT TIME ZONE 'UTC' THEN 1 ELSE r."count" + 1 END,
      "resetsAt" = CASE WHEN r."resetsAt" <= now() AT TIME ZONE 'UTC' THEN excluded."resetsAt" ELSE r."resetsAt" END
    RETURNING "count"`;
  if ((row?.count ?? 0) > limit) {
    throw new AppError("RATE_LIMITED", "Too many attempts. Please wait a few minutes and try again.");
  }
}
