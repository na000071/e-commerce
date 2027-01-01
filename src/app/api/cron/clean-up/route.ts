import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "@/env";
import { cleanUp } from "@/server/clean-up";

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Started by the host's scheduler, which sends the secret. Vercel does this by itself. */
export async function GET(request: Request): Promise<Response> {
  const expected = env.CRON_SECRET ? `Bearer ${env.CRON_SECRET}` : null;
  const given = request.headers.get("authorization") ?? "";
  // Comparing hashes takes the same time for every wrong guess.
  if (!expected || !timingSafeEqual(digest(given), digest(expected))) {
    return new Response("Not found", { status: 404 });
  }
  return Response.json(await cleanUp());
}
