import "server-only";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: "must be a PostgreSQL address. Copy .env.example to .env.local.",
  }),
  /** Signs sign-in cookies and email links. Changing it signs everyone out. */
  AUTH_SECRET: z.string("is missing. See .env.example.").min(32, "must have at least 32 characters. See .env.example."),
  /** Where the site lives. Email links use this, never the address a visitor's request claims. */
  SITE_URL: z.url({ protocol: /^https?$/, error: "must be the site's address, such as http://localhost:3000." }),
  /** Development and tests only: emails are saved here instead of being sent. Empty means off. */
  EMAIL_OUTBOX_DIR: z.string().optional(),
});

const result = schema.safeParse(process.env);
if (!result.success) {
  // Names and reasons only, so secret values never reach the logs.
  const problems = result.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`);
  throw new Error(`Environment variables are not set up: ${problems.join("; ")}`);
}

export const env = result.data;
