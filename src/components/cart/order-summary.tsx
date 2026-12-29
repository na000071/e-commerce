import Form from "next/form";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/field";
import { provinces, type ProvinceCode } from "@/lib/canada";
import { cx } from "@/lib/cx";
import { formatMoney } from "@/lib/money";
import type { CartView } from "@/server/cart/cart";
import type { ShippingQuote } from "@/server/shipping/shipping";

function deliveryTime({ minDays, maxDays }: ShippingQuote): string {
  if (minDays === null || maxDays === null) return "";
  return minDays === maxDays ? `, ${maxDays} days` : `, ${minDays} to ${maxDays} days`;
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cx("flex justify-between gap-6", strong && "border-t border-brown pt-4 text-lg font-medium")}>
      <dt>{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}

export function OrderSummary({
  cart,
  province,
  quotes,
  couponForm,
}: {
  cart: CartView;
  province: ProvinceCode | null;
  quotes: ShippingQuote[];
  couponForm: ReactNode;
}) {
  const [cheapest] = quotes;
  const deliveryText = !province
    ? "Choose a province"
    : !cheapest
      ? "Not available"
      : cheapest.priceCents === 0
        ? "Free"
        : formatMoney(cheapest.priceCents);

  return (
    <section aria-labelledby="summary-title" className="bg-sand p-6 md:p-8">
      <h2 id="summary-title" className="text-heading">
        Order summary
      </h2>

      <div className="mt-6">{couponForm}</div>

      <Form action="/cart" scroll={false} className="mt-6 border-t border-line pt-6">
        <div className="flex items-end gap-3">
          <div className="min-w-0 flex-1">
            <SelectField key={province} label="Deliver to" name="province" defaultValue={province ?? ""} required>
              <option value="" disabled>
                Province or territory
              </option>
              {provinces.map(({ code, name }) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </SelectField>
          </div>
          <Button type="submit" variant="secondary">
            Estimate
          </Button>
        </div>
      </Form>
      <div role="status" className="mt-3 text-sm">
        {province && !cheapest && <p>We don’t have a delivery option for this area yet.</p>}
        {cheapest && (
          <ul className="space-y-1">
            {quotes.map((quote) => (
              <li key={quote.id}>
                {quote.name}: {quote.priceCents === 0 ? "free" : formatMoney(quote.priceCents)}
                {deliveryTime(quote)}
              </li>
            ))}
          </ul>
        )}
      </div>

      <dl className="mt-6 space-y-3 border-t border-line pt-6">
        <Row label="Subtotal" value={formatMoney(cart.subtotalCents)} />
        {cart.discountCents > 0 && <Row label="Discount" value={formatMoney(-cart.discountCents)} />}
        <Row label={cheapest ? "Delivery, from" : "Delivery"} value={deliveryText} />
        <Row label="Tax" value="Added at checkout" />
        <Row
          strong
          label="Estimated total before tax"
          value={formatMoney(cart.subtotalCents - cart.discountCents + (cheapest?.priceCents ?? 0))}
        />
      </dl>
      <p className="mt-6 border-l-2 border-terracotta pl-4">Checkout isn’t open yet.</p>
    </section>
  );
}
