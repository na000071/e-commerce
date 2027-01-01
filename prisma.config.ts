import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Values already set by the host or a test run win over the file.
if (!process.env.DATABASE_URL && existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  // Empty is fine for `prisma generate`, which needs no database.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
