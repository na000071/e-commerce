import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { Container } from "@/components/ui/container";
import { privatePage } from "@/lib/page-metadata";
import { listAddresses } from "@/server/account/addresses";
import { getCurrentUser } from "@/server/auth/session";
import { getCart } from "@/server/cart/cart";
import { readCartOwner } from "@/server/cart/cart-owner";
import { isCheckoutOpen, isTestMode } from "@/server/checkout/stripe";
import { quoteAllProvinces } from "@/server/shipping/shipping";
import { startCheckoutAction } from "./actions";

export const metadata: Metadata = { title: "Checkout", ...privatePage };

export default async function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  const user = await getCurrentUser();
  const cart = await getCart(await readCartOwner());
  // The cart page explains what needs fixing.
  if (!isCheckoutOpen || !cart.isReady || cart.coupon?.problem) redirect("/cart");

  const [addresses, quotesByProvince] = await Promise.all([
    user ? listAddresses(user.id) : [],
    quoteAllProvinces(cart.subtotalCents - cart.discountCents),
  ]);

  return (
    <Container className="pt-12 pb-20 md:pt-16 md:pb-28">
      <h1 className="text-title">Checkout</h1>
      {(await searchParams).cancelled !== undefined && (
        <p role="status" className="mt-6 border-l-2 border-terracotta pl-4">
          You left the payment page. Nothing was charged, and your cart is still here.
        </p>
      )}
      <div className="mt-10">
        <CheckoutForm
          cart={cart}
          accountEmail={user?.email ?? null}
          addresses={addresses}
          quotesByProvince={quotesByProvince}
          isTestMode={isTestMode}
          action={startCheckoutAction}
        />
      </div>
    </Container>
  );
}
