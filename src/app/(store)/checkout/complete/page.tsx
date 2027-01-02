import type { Metadata } from "next";
import { PaymentProgress } from "@/components/checkout/payment-progress";
import { OrderDetails } from "@/components/order/order-details";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { privatePage } from "@/lib/page-metadata";
import { readCartOwner } from "@/server/cart/cart-owner";
import { canSendEmail } from "@/server/email/send-email";
import { getCheckoutResult } from "@/server/orders/orders";

export const metadata: Metadata = { title: "Your order", ...privatePage };

/** Only reports what happened. Opening this page never creates an order. */
export default async function CheckoutCompletePage({ searchParams }: PageProps<"/checkout/complete">) {
  const { checkout } = await searchParams;
  const owner = await readCartOwner();
  const checkoutId = typeof checkout === "string" ? checkout : "";
  const result = owner ? await getCheckoutResult(owner, checkoutId) : null;

  if (result?.order) {
    const { order } = result;
    return (
      <Container className="pt-12 pb-20 md:pt-16 md:pb-28">
        <h1 className="text-title">Thank you for your order</h1>
        <p className="mt-4 mb-12 max-w-prose text-lg break-words">
          Your order number is <strong className="font-medium">{order.number}</strong>.
          {canSendEmail && ` We’re sending a confirmation to ${order.email}.`}
        </p>
        <OrderDetails order={order} />
        <ButtonLink href="/shop" variant="secondary" className="mt-12">
          Continue shopping
        </ButtonLink>
      </Container>
    );
  }

  const [title, content] = !result
    ? [
        "We can’t show this order here",
        <p key="text" className="text-lg">
          Orders can only be seen in the browser or account they were placed with. If you paid, your order is safe.
        </p>,
      ]
    : result.status === "OPEN"
      ? ["Confirming your payment", <PaymentProgress key="progress" checkoutId={checkoutId} />]
      : [
          "This payment wasn’t completed",
          <p key="text" className="text-lg">
            Nothing was charged. Your cart is still here if you’d like to try again.
          </p>,
        ];

  return (
    <Container className="pt-12 pb-20 md:pt-16 md:pb-28">
      <h1 className="text-title">{title}</h1>
      <div className="mt-6 max-w-prose">{content}</div>
      {result?.status !== "OPEN" && (
        <ButtonLink href={result ? "/cart" : "/account/orders"} className="mt-8">
          {result ? "Go to your cart" : "See orders in your account"}
        </ButtonLink>
      )}
    </Container>
  );
}
