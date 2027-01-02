"use client";

import { useEffect, useRef, useState } from "react";
import { AddressFields } from "@/components/account/address-fields";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { Link } from "@/components/ui/link";
import { SummaryRow } from "@/components/ui/summary-row";
import { deliveryTime } from "@/lib/delivery-time";
import { formatMoney } from "@/lib/money";
import { useFormAction, type FormAction } from "@/lib/use-form-action";
import type { SavedAddress } from "@/server/account/addresses";
import type { CartView } from "@/server/cart/cart";
import type { ShippingQuote } from "@/server/shipping/shipping";

const sectionTitle = "mb-5 text-heading";

/** Everything here is for display. The server works out every amount again. */
export function CheckoutForm({
  cart,
  accountEmail,
  addresses,
  quotesByProvince,
  isTestMode,
  action,
}: {
  cart: CartView;
  /** Null for guests, who type theirs. */
  accountEmail: string | null;
  /** The default address comes first. */
  addresses: SavedAddress[];
  quotesByProvince: Record<string, ShippingQuote[]>;
  isTestMode: boolean;
  action: FormAction;
}) {
  const { formProps, fieldError, isPending, result } = useFormAction(action);
  const [address, setAddress] = useState(addresses[0]);
  const [region, setRegion] = useState(addresses[0]?.region ?? "");
  const [chosenRateId, setChosenRateId] = useState("");

  // Coming back from the payment page, browsers fill the form in again without telling the page.
  const addressFields = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const read = () => {
      const filledIn = addressFields.current?.querySelector<HTMLSelectElement>('[name="region"]')?.value;
      if (filledIn) setRegion(filledIn);
    };
    read();
    window.addEventListener("pageshow", read);
    return () => window.removeEventListener("pageshow", read);
  }, []);

  const quotes = quotesByProvince[region] ?? [];
  const delivery = quotes.find(({ id }) => id === chosenRateId) ?? quotes[0];
  const orderCents = cart.subtotalCents - cart.discountCents;

  return (
    <form {...formProps} className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[1fr_26rem] lg:gap-16">
      <input type="hidden" name="seenCents" value={orderCents} />
      <div className="grid grid-cols-1 gap-12">
        <section aria-labelledby="contact-title">
          <h2 id="contact-title" className={sectionTitle}>
            Contact
          </h2>
          {accountEmail ? (
            <p className="break-words">
              <span className="block font-medium">Email</span>
              {accountEmail}
            </p>
          ) : (
            <>
              <TextField
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
                hint="For your order confirmation."
                required
                error={fieldError("email")}
              />
              <p className="mt-3">
                Have an account?{" "}
                <Link href="/sign-in?next=/checkout" className="underline underline-offset-4">
                  Sign in
                </Link>
              </p>
            </>
          )}
        </section>

        <section aria-labelledby="address-title">
          <h2 id="address-title" className={sectionTitle}>
            Delivery address
          </h2>
          <div ref={addressFields} className="grid grid-cols-1 gap-5">
            {addresses.length > 0 && (
              <SelectField
                label="Saved addresses"
                value={address?.id ?? ""}
                onChange={(event) => {
                  const next = addresses.find(({ id }) => id === event.target.value);
                  setAddress(next);
                  setRegion(next?.region ?? "");
                }}
              >
                {addresses.map(({ id, fullName, line1, city }) => (
                  <option key={id} value={id}>
                    {fullName}, {line1}, {city}
                  </option>
                ))}
                <option value="">A different address</option>
              </SelectField>
            )}
            <AddressFields
              key={address?.id ?? "new"}
              address={address}
              fieldError={fieldError}
              onRegionChange={setRegion}
            />
          </div>
        </section>

        <fieldset aria-describedby={fieldError("shippingRateId") && "delivery-error"}>
          <legend>
            <h2 className={sectionTitle}>Delivery method</h2>
          </legend>
          <div role="status">
            {!region && <p>Choose a province or territory to see delivery methods.</p>}
            {region && !delivery && <p>We don’t have a delivery option for this area yet.</p>}
          </div>
          {delivery && (
            <div className="border-t border-line">
              {quotes.map((quote) => (
                <label
                  key={quote.id}
                  className="flex min-h-14 cursor-pointer items-center gap-4 border-b border-line py-3"
                >
                  <input
                    type="radio"
                    name="shippingRateId"
                    value={quote.id}
                    checked={quote.id === delivery.id}
                    onChange={() => setChosenRateId(quote.id)}
                    className="size-5 shrink-0 accent-olive"
                  />
                  <span className="flex-1">
                    {quote.name}
                    <span className="block text-sm text-brown-soft">{deliveryTime(quote)}</span>
                  </span>
                  <span className="font-medium">
                    {quote.priceCents === 0 ? "Free" : formatMoney(quote.priceCents)}
                  </span>
                </label>
              ))}
            </div>
          )}
          {fieldError("shippingRateId") && (
            <p id="delivery-error" className="mt-2 text-sm font-medium text-error">
              {fieldError("shippingRateId")}
            </p>
          )}
        </fieldset>
      </div>

      <section aria-labelledby="summary-title" className="bg-sand p-6 md:p-8">
        <h2 id="summary-title" className="text-heading">
          Your order
        </h2>
        <ul className="mt-6 space-y-3">
          {cart.lines.map((line) => (
            <li key={line.variantId} className="flex justify-between gap-6">
              <span>
                {line.quantity} × {line.productName}
                {line.variantName && `, ${line.variantName}`}
              </span>
              <span>{formatMoney(line.totalCents)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4">
          <Link href="/cart" className="inline-block py-2 underline underline-offset-4">
            Change your cart
          </Link>
        </p>
        <dl className="mt-4 space-y-3 border-t border-line pt-6">
          <SummaryRow label="Subtotal" value={formatMoney(cart.subtotalCents)} />
          {cart.discountCents > 0 && <SummaryRow label="Discount" value={formatMoney(-cart.discountCents)} />}
          <SummaryRow
            label="Delivery"
            value={!delivery ? "Not chosen yet" : delivery.priceCents === 0 ? "Free" : formatMoney(delivery.priceCents)}
          />
          <SummaryRow label="Tax" value="Shown before you pay" />
          <SummaryRow strong label="Total before tax" value={formatMoney(orderCents + (delivery?.priceCents ?? 0))} />
        </dl>
        <Button type="submit" disabled={isPending} className="mt-6 w-full">
          {isPending ? "Opening payment…" : "Continue to payment"}
        </Button>
        <div className="mt-3">
          <FormMessage result={result} />
        </div>
        <p className="mt-3 text-sm">You’ll pay on Stripe’s secure page. We never see your card details.</p>
        {isTestMode && (
          <p className="mt-4 border-l-2 border-terracotta pl-4 text-sm">
            Test mode: no real money is taken. Use card number 4242 4242 4242 4242, any future date and any three
            digits.
          </p>
        )}
      </section>
    </form>
  );
}
