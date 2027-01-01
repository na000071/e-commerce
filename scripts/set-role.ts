import { existsSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

/**
 * Gives or removes administrator access: npm run user:role -- person@example.com ADMIN
 * It needs direct access to the database. Nothing on the website can do this.
 */
async function main() {
  if (!process.env.DATABASE_URL && existsSync(".env.local")) process.loadEnvFile(".env.local");
  const [email, role] = process.argv.slice(2);
  if (!email || (role !== "ADMIN" && role !== "CUSTOMER")) {
    throw new Error("Use: npm run user:role -- person@example.com ADMIN (or CUSTOMER)");
  }

  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    const user = await db.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) throw new Error("There is no account with that email address.");
    if (role === "ADMIN" && !user.emailVerified) throw new Error("That email address is not confirmed yet.");
    await db.$transaction([
      db.user.update({ where: { id: user.id }, data: { role } }),
      db.auditLog.create({
        data: { action: "user.role", entityType: "User", entityId: user.id, details: { from: user.role, to: role } },
      }),
    ]);
    console.log(`Done: the account is now ${role}.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
