"use client";

import { useId, useState } from "react";
import { cx } from "@/lib/cx";
import { formatMoney } from "@/lib/money";
import type { Availability, ProductVariant } from "@/server/catalog/types";

const availabilityText: Record<Availability, string> = {
  in_stock: "In stock",
  low_stock: "Only a few left",
  out_of_stock: "Out of stock",
};

/** Shows the price and availability of the chosen size. Milestone 5 adds the cart controls here. */
export function VariantPicker({ variants }: { variants: ProductVariant[] }) {
  const groupName = useId();
  const firstAvailable = variants.find((variant) => variant.availability !== "out_of_stock");
  const [selectedId, setSelectedId] = useState((firstAvailable ?? variants[0])?.id);
  const selected = variants.find((variant) => variant.id === selectedId);
  if (!selected) return null;

  return (
    <div>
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

      {variants.length > 1 && (
        <fieldset className="mt-8">
          <legend className="font-medium">Size</legend>
          <div className="mt-3 flex flex-wrap gap-3">
            {variants.map((variant) => (
              <label key={variant.id} className="cursor-pointer">
                <input
                  type="radio"
                  name={groupName}
                  value={variant.id}
                  checked={variant.id === selectedId}
                  onChange={() => setSelectedId(variant.id)}
                  className="peer sr-only"
                />
                <span className="flex min-h-12 items-center border border-control px-5 peer-checked:border-brown peer-checked:bg-brown peer-checked:text-ivory peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-brown">
                  {variant.name}
                  {variant.availability === "out_of_stock" && ", out of stock"}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}
