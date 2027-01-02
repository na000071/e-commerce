import type { Metadata } from "next";
import { CartLines } from "@/components/cart/cart-lines";
import { CouponForm } from "@/components/cart/coupon-form";
import { OrderSummary } from "@/components/cart/order-summary";
import { Container } from "@/components/ui/container";
import { parseProvince } from "@/lib/canada";
import { privatePage } from "@/lib/page-metadata";
import { getCart } from "@/server/cart/cart";
import { readCartOwner } from "@/server/cart/cart-owner";
import { isCheckoutOpen } from "@/server/checkout/stripe";
import { quoteShipping } from "@/server/shipping/shipping";
import { applyCouponAction, removeCouponAction, removeItemAction, setQuantityAction } from "./actions";

export const metadata: Metadata = { title: "Your cart", ...privatePage };

export default async function CartPage({ searchParams }: PageProps<"/cart">) {
  const province = parseProvince((await searchParams).province);
  const cart = await getCart(await readCartOwner());
  const quotes =
    province && cart.subtotalCents > 0
      ? await quoteShipping("CA", province, cart.subtotalCents - cart.discountCents)
      : [];

  return (
    <Container className="pt-12 pb-20 md:pt-16 md:pb-28">
      <h1 className="mb-6 text-title">Your cart</h1>
      <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[1fr_26rem] lg:gap-16">
        <CartLines
          lines={cart.lines}
          setQuantityAction={setQuantityAction}
          removeItemAction={removeItemAction}
        />
        {cart.lines.length > 0 && (
          <OrderSummary
            cart={cart}
            province={province}
            quotes={quotes}
            isCheckoutOpen={isCheckoutOpen}
            couponForm={
              <CouponForm coupon={cart.coupon} applyAction={applyCouponAction} removeAction={removeCouponAction} />
            }
          />
        )}
      </div>
    </Container>
  );
}
