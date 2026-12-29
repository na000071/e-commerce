import "server-only";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: "must be a PostgreSQL address. Copy .env.example to .env.local.",
  }),
});

const result = schema.safeParse(process.env);
if (!result.success) {
  // Names and reasons only, so secret values never reach the logs.
  const problems = result.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`);
  throw new Error(`Environment variables are not set up: ${problems.join("; ")}`);
}

export const env = result.data;
