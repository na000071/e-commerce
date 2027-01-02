import { redirect } from "next/navigation";
import { readCartOwner } from "@/server/cart/cart-owner";
import { cancelOpenCheckouts } from "@/server/checkout/checkout";
import { isCheckoutOpen } from "@/server/checkout/stripe";
import { reportError } from "@/server/report-error";

/** Stripe's Back button leads here. Releases the stock at once instead of after half an hour. */
export async function GET() {
  const owner = await readCartOwner();
  let paid: string | null = null;
  if (owner && isCheckoutOpen) {
    try {
      paid = await cancelOpenCheckouts(owner);
    } catch (error) {
      // The stock is released later, when the payment page expires.
      reportError("Could not cancel a checkout", error);
    }
  }
  redirect(paid ? `/checkout/complete?checkout=${paid}` : "/checkout?cancelled");
}
