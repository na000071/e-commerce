import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";
import { env } from "@/env";
import { PrismaClient } from "@/generated/prisma/client";

function createClient() {
  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    // Shows the error page when the database does not answer, instead of leaving visitors waiting.
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 5000,
  });
  // Vercel pauses idle servers. This closes their connections first, and does nothing elsewhere.
  attachDatabasePool(pool);
  return new PrismaClient({ adapter: new PrismaPg(pool, { disposeExternalPool: true }) });
}

// Development reloads modules often. Keeping one client avoids running out of connections.
const store = globalThis as typeof globalThis & { prismaClient?: ReturnType<typeof createClient> };

export const db = store.prismaClient ?? createClient();
if (process.env.NODE_ENV !== "production") store.prismaClient = db;
