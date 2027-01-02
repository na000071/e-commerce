import { z } from "zod";
import { addressInput, emailInput } from "./account-input";

/** What the checkout form may say. It never includes a price that is trusted. */
export const checkoutInput = addressInput.extend({
  shippingRateId: z.string("Choose a delivery method.").min(1, "Choose a delivery method.").max(64),
  /** The order value the customer was looking at. Only used to notice that it has changed since. */
  seenCents: z.coerce.number().int().min(0),
});

/** Guests type their email. For a signed-in customer the account's own email is used. */
export const guestInput = z.object({ email: emailInput });

export type CheckoutInput = z.output<typeof checkoutInput>;
