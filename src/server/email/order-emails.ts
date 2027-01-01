import "server-only";
import { site } from "@/content/site";
import { env } from "@/env";
import { formatMoney } from "@/lib/money";
import { db } from "@/server/db";
import { canSendEmail, sendEmail } from "./send-email";

/** Leaves out the address, which the customer typed: see the rule about emails in docs/conventions.md. */
export async function sendOrderConfirmation(orderId: string): Promise<void> {
  if (!canSendEmail) return;
  try {
    const order = await db.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { items: { orderBy: { productName: "asc" } } },
    });
    const items = order.items.map(
      ({ quantity, productName, variantName, totalCents }) =>
        `${quantity} x ${productName}${variantName && `, ${variantName}`}: ${formatMoney(totalCents)}`,
    );
    const totals = [
      `Subtotal: ${formatMoney(order.subtotalCents)}`,
      ...(order.discountCents ? [`Discount: ${formatMoney(-order.discountCents)}`] : []),
      `${order.shippingMethod}: ${order.shippingCents ? formatMoney(order.shippingCents) : "Free"}`,
      `Tax: ${formatMoney(order.taxCents)}`,
      `Total paid: ${formatMoney(order.totalCents)} CAD`,
    ];
    const link = order.userId
      ? `\n\nSee your order: ${new URL(`/account/orders/${order.number}`, env.SITE_URL).href}`
      : "";
    await sendEmail({
      to: order.email,
      subject: `Your ${site.name} order ${order.number}`,
      text: `Thank you. Your payment is complete and we have your order.

Order ${order.number}

${items.join("\n")}

${totals.join("\n")}${link}`,
    });
  } catch (error) {
    // The order is already safe. A missing email must not make Stripe think it failed.
    console.error(`Could not send the confirmation for order ${orderId}`, error);
  }
}
