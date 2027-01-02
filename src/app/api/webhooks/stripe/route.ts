import type Stripe from "stripe";
import { syncCheckout } from "@/server/checkout/checkout";
import { syncRefunds } from "@/server/checkout/refunds";
import { isCheckoutOpen, readStripeEvent } from "@/server/checkout/stripe";
import { db } from "@/server/db";
import { reportError } from "@/server/report-error";

/**
 * Stripe's messages about payments and refunds. The signature proves who sent them, and the details are then
 * read from Stripe itself. Anything but a 2xx reply makes Stripe try again later.
 */
export async function POST(request: Request): Promise<Response> {
  if (!isCheckoutOpen) return new Response("Payments are not set up.", { status: 503 });

  let event: Stripe.Event;
  try {
    event = readStripeEvent(await request.text(), request.headers.get("stripe-signature") ?? "");
  } catch {
    return new Response("This message is not signed by Stripe.", { status: 400 });
  }

  try {
    const { id, type } = event;
    // Stripe may send the same message twice at once, so an existing row is not an error.
    await db.webhookEvent.createMany({ data: { id, type }, skipDuplicates: true });
    const seen = await db.webhookEvent.findUnique({ where: { id } });
    if (seen?.processedAt) return new Response("Already handled.");
    if (event.type.startsWith("checkout.session.")) {
      await syncCheckout((event.data.object as Stripe.Checkout.Session).id);
    } else if (event.type.startsWith("refund.")) {
      const payment = (event.data.object as Stripe.Refund).payment_intent;
      if (payment) await syncRefunds(typeof payment === "string" ? payment : payment.id);
    }
    await db.webhookEvent.update({ where: { id }, data: { processedAt: new Date() } });
    return new Response("Handled.");
  } catch (error) {
    reportError(`Stripe message ${event.id} (${event.type}) failed`, error);
    return new Response("This message could not be handled yet.", { status: 500 });
  }
}
