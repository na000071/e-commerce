"use client";

import { startTransition, useActionState, useState } from "react";
import { QuantitySelect } from "@/components/cart/quantity-select";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import { Link } from "@/components/ui/link";
import type { ActionResult } from "@/lib/action-result";
import { cx } from "@/lib/cx";
import { formatMoney } from "@/lib/money";
import type { Availability, ProductVariant } from "@/server/catalog/types";

const availabilityText: Record<Availability, string> = {
  in_stock: "In stock",
  low_stock: "Only a few left",
  out_of_stock: "Out of stock",
};

/** Size, price, availability, quantity and Add to cart. */
export function PurchaseForm({
  variants,
  action,
}: {
  variants: ProductVariant[];
  action: (previous: ActionResult, form: FormData) => Promise<ActionResult>;
}) {
  const firstAvailable = variants.find((variant) => variant.availability !== "out_of_stock");
  const [selectedId, setSelectedId] = useState((firstAvailable ?? variants[0])?.id);
  const [result, submit, isPending] = useActionState(action, null);
  const selected = variants.find((variant) => variant.id === selectedId);
  if (!selected) return null;
  const isSoldOut = selected.availability === "out_of_stock";

  return (
    <form
      // Handled here instead of through `action`, which would reset the chosen size.
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(() => submit(form));
      }}
    >
      <p role="status">
        <span className="block text-heading">{formatMoney(selected.priceCents)}</span>
        <span
          className={cx(
            "mt-1 block font-medium",
            selected.availability === "in_stock" ? "text-olive" : "text-terracotta-dark",
          )}
        >
          {availabilityText[selected.availability]}
        </span>
      </p>

      {variants.length > 1 ? (
        <fieldset className="mt-8">
          <legend className="font-medium">Size</legend>
          <div className="mt-3 flex flex-wrap gap-3">
            {variants.map((variant) => (
              <label key={variant.id} className="cursor-pointer">
                <input
                  type="radio"
                  name="variantId"
                  value={variant.id}
                  checked={variant.id === selectedId}
                  onChange={() => setSelectedId(variant.id)}
                  className="peer sr-only"
                />
                <span className="flex min-h-12 items-center border border-control px-5 peer-checked:border-brown peer-checked:bg-brown peer-checked:text-ivory forced-colors:peer-checked:forced-color-adjust-none forced-colors:peer-checked:bg-[Highlight] forced-colors:peer-checked:text-[HighlightText] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-brown">
                  {variant.name}
                  {variant.availability === "out_of_stock" && ", out of stock"}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <input type="hidden" name="variantId" value={selected.id} />
      )}

      <div className="mt-8 flex items-end gap-4">
        <div className="w-28">
          <QuantitySelect disabled={isSoldOut} />
        </div>
        <Button type="submit" disabled={isSoldOut || isPending} className="flex-1">
          {isSoldOut ? "Out of stock" : isPending ? "Adding…" : "Add to cart"}
        </Button>
      </div>
      <div className="mt-4 min-h-6">
        <FormMessage result={result}>
          <Link href="/cart" className="underline underline-offset-4">
            View cart
          </Link>
        </FormMessage>
      </div>
    </form>
  );
}
