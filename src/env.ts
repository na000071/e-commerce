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
  /** Sends real emails through Resend. Both values are needed. Ignored while EMAIL_OUTBOX_DIR is set. */
  RESEND_API_KEY: z.string().regex(/^(re_\w+)?$/, "must be a Resend key, starting with re_.").optional(),
  /** Who emails come from: an address at a domain that Resend has checked. */
  EMAIL_FROM: z.union([z.literal(""), z.email("must be an email address.")]).optional(),
  /** Gets an email about every new order. Empty means off. */
  SHOP_ALERT_EMAIL: z.union([z.literal(""), z.email("must be an email address.")]).optional(),
  /** Payments. Checkout stays closed until both Stripe values are set. Empty means off. */
  STRIPE_SECRET_KEY: z
    .string()
    .regex(/^((sk|rk)_(test|live)_\w+)?$/, "must be a Stripe secret key, starting with sk_test_ or sk_live_.")
    .optional(),
  /** Proves that payment messages really come from Stripe. */
  STRIPE_WEBHOOK_SECRET: z
    .string()
    .regex(/^(whsec_\w+)?$/, "must be a Stripe signing secret, starting with whsec_.")
    .optional(),
  /** Automated tests only: the address of a stand-in for Stripe. Ignored with a live key. */
  STRIPE_TEST_SERVER: z.url({ hostname: /^(localhost|127\.0\.0\.1)$/ }).optional(),
  /** Where error alerts go, from Sentry's project settings. Empty means errors are only logged. */
  SENTRY_DSN: z.union([z.literal(""), z.url("must be the DSN address from Sentry.")]).optional(),
  /** Lets the host's scheduler, and nobody else, start the clean-up job. Empty means off. */
  CRON_SECRET: z.string().regex(/^(.{32,})?$/, "must have at least 32 characters.").optional(),
});

const result = schema.safeParse(process.env);
if (!result.success) {
  // Names and reasons only, so secret values never reach the logs.
  const problems = result.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`);
  throw new Error(`Environment variables are not set up: ${problems.join("; ")}`);
}

export const env = result.data;
