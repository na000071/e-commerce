import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { env } from "@/env";
import { PrismaClient } from "@/generated/prisma/client";

function createClient() {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
}

// Development reloads modules often. Keeping one client avoids running out of connections.
const store = globalThis as typeof globalThis & { prismaClient?: ReturnType<typeof createClient> };

export const db = store.prismaClient ?? createClient();
if (process.env.NODE_ENV !== "production") store.prismaClient = db;
