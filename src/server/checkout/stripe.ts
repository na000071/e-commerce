import "server-only";
import Stripe from "stripe";
import { site } from "@/content/site";
import { env } from "@/env";

const key = env.STRIPE_SECRET_KEY ?? "";

/** No real money moves with a test key. */
export const isTestMode = /^(sk|rk)_test_/.test(key);

/**
 * Both values are needed: without the signing secret a payment would succeed but never become an
 * order. Real payments also stay off while the site says it is only a preview.
 */
export const isCheckoutOpen = Boolean(key && env.STRIPE_WEBHOOK_SECRET) && (isTestMode || !site.previewNotice);

const testServer = isTestMode && env.STRIPE_TEST_SERVER ? new URL(env.STRIPE_TEST_SERVER) : null;

let client: Stripe | undefined;

/** Created on first use, so the site runs without a key. */
export function stripe(): Stripe {
  if (!isCheckoutOpen) throw new Error("Stripe is not set up. See .env.example.");
  return (client ??= new Stripe(key, {
    telemetry: false,
    timeout: 20_000,
    ...(testServer && { host: testServer.hostname, port: testServer.port, protocol: "http" }),
  }));
}

/** Throws unless the message was signed by Stripe. */
export function readStripeEvent(body: string, signature: string): Stripe.Event {
  return stripe().webhooks.constructEvent(body, signature, env.STRIPE_WEBHOOK_SECRET ?? "");
}
