import "server-only";
import type Stripe from "stripe";
import { site } from "@/content/site";
import { env } from "@/env";
import type { Snapshot } from "./snapshot";
import { stripe } from "./stripe";

export type Payable = {
  id: string;
  email: string;
  discountCents: number;
  shippingCents: number;
  expiresAt: Date;
};

const currency = "cad";

/**
 * Opens a page on Stripe for exactly this order. The customer cannot change anything on it except
 * how they pay. Stripe adds tax for the delivery address, using the registrations the shop has
 * entered in Stripe.
 */
export async function createPaymentPage(
  attempt: Payable,
  { lines, address, shippingMethod, couponCode }: Snapshot,
): Promise<Stripe.Checkout.Session> {
  const stripeAddress = {
    line1: address.line1,
    line2: address.line2 ?? undefined,
    city: address.city,
    state: address.region,
    postal_code: address.postalCode,
    country: "CA",
  };
  // Tax follows the delivery address, which Stripe reads from a customer record.
  const customer = await stripe().customers.create({
    email: attempt.email,
    name: address.fullName,
    shipping: { name: address.fullName, address: stripeAddress },
  });
  const coupon =
    attempt.discountCents > 0
      ? await stripe().coupons.create({
          name: couponCode ?? "Discount",
          amount_off: attempt.discountCents,
          currency,
          duration: "once",
          max_redemptions: 1,
        })
      : null;

  return stripe().checkout.sessions.create({
    mode: "payment",
    client_reference_id: attempt.id,
    customer: customer.id,
    line_items: lines.map(({ productName, variantName, unitPriceCents, quantity }) => ({
      quantity,
      price_data: {
        currency,
        unit_amount: unitPriceCents,
        tax_behavior: "exclusive",
        product_data: { name: variantName ? `${productName}, ${variantName}` : productName },
      },
    })),
    shipping_options: [
      {
        shipping_rate_data: {
          type: "fixed_amount",
          display_name: shippingMethod,
          fixed_amount: { amount: attempt.shippingCents, currency },
          tax_behavior: "exclusive",
        },
      },
    ],
    discounts: coupon ? [{ coupon: coupon.id }] : undefined,
    automatic_tax: { enabled: true },
    // Cards, Apple Pay and Google Pay are confirmed at once. Methods that take days to confirm
    // would outlast the time stock is held.
    allowed_payment_method_types: ["card"],
    adaptive_pricing: { enabled: false },
    expires_at: Math.floor(attempt.expiresAt.getTime() / 1000),
    success_url: new URL(`/checkout/complete?checkout=${attempt.id}`, env.SITE_URL).href,
    cancel_url: new URL("/checkout/cancelled", env.SITE_URL).href,
    branding_settings: { display_name: site.name, button_color: "#555b40", background_color: "#f7f3eb" },
  });
}
