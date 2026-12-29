import { execSync } from "node:child_process";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";

/** Creates the database if needed and applies every migration. */
export function migrate(url: string) {
  execSync("npx prisma migrate deploy", { env: { ...process.env, DATABASE_URL: url }, stdio: "pipe" });
}

export function connect(url: string) {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

export async function eraseEverything(db: PrismaClient) {
  const [current] = await db.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
  if (!current || !/_(test|e2e)$/.test(current.name)) {
    throw new Error(`Refusing to erase "${current?.name}": it is not a test database.`);
  }
  await db.$executeRawUnsafe(`
    DO $$ BEGIN
      EXECUTE (
        SELECT 'TRUNCATE ' || string_agg(format('%I.%I', schemaname, tablename), ', ') || ' CASCADE'
        FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
      );
    END $$`);
}
