"use client";

import { startTransition, useActionState, useEffect, useOptimistic, useRef } from "react";
import { ProductMedia, toPictures } from "@/components/product/product-media";
import { ButtonLink } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import { Link } from "@/components/ui/link";
import type { ActionResult } from "@/lib/action-result";
import { formatMoney } from "@/lib/money";
import type { CartLine } from "@/server/cart/cart";
import { QuantitySelect } from "./quantity-select";

type Action = (previous: ActionResult, form: FormData) => Promise<ActionResult>;

function toForm(values: Record<string, string>): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(values)) form.set(name, value);
  return form;
}

function Line({
  line,
  onQuantity,
  onRemove,
}: {
  line: CartLine;
  onQuantity: (quantity: string) => void;
  onRemove: () => void;
}) {
  // Shows the new choice at once, and goes back by itself if the server refuses it.
  const [quantity, setQuantity] = useOptimistic(line.quantity);
  const [picture] = toPictures({ slug: line.slug, name: line.productName }, line.image ? [line.image] : []);
  const fullName = line.variantName ? `${line.productName}, ${line.variantName}` : line.productName;

  return (
    <li className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 border-b border-line py-6 max-[16rem]:grid-cols-1 sm:grid-cols-[7rem_1fr] sm:gap-6">
      {picture && <ProductMedia picture={picture} decorative sizes="7rem" />}
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 className="text-lg">
            <Link
              href={`/products/${line.slug}`}
              className="decoration-terracotta underline-offset-4 hover:underline"
            >
              {line.productName}
            </Link>
          </h2>
          {!line.isUnavailable && <p className="font-medium">{formatMoney(line.totalCents)}</p>}
        </div>
        <p className="text-brown-soft">
          {line.variantName && `${line.variantName}, `}
          {formatMoney(line.unitPriceCents)} each
        </p>
        {line.problem && <p className="mt-2 font-medium text-error">{line.problem}</p>}
        <div className="mt-3 flex flex-wrap items-end gap-x-6">
          {!line.isUnavailable && (
            <div className="w-28">
              <QuantitySelect
                aria-label={`Quantity of ${fullName}`}
                value={quantity}
                onChange={(event) => {
                  const next = event.target.value;
                  startTransition(() => {
                    setQuantity(Number(next));
                    onQuantity(next);
                  });
                }}
              />
            </div>
          )}
          <button
            type="button"
            onClick={() => startTransition(onRemove)}
            className="min-h-12 underline underline-offset-4"
          >
            Remove<span className="sr-only"> {fullName}</span>
          </button>
        </div>
      </div>
    </li>
  );
}

export function CartLines({
  lines,
  setQuantityAction,
  removeItemAction,
}: {
  lines: CartLine[];
  setQuantityAction: Action;
  removeItemAction: Action;
}) {
  // One queue for both kinds of change, so they always apply in the order they were made.
  const [result, change] = useActionState(
    (previous: ActionResult, { action, form }: { action: Action; form: FormData }) => action(previous, form),
    null,
  );

  // A removed line takes the keyboard focus with it, so move focus to the message.
  const messages = useRef<HTMLDivElement>(null);
  const previousCount = useRef(lines.length);
  useEffect(() => {
    if (lines.length < previousCount.current) messages.current?.focus();
    previousCount.current = lines.length;
  }, [lines.length]);

  return (
    <div>
      <div ref={messages} tabIndex={-1} className="min-h-6 outline-none">
        <FormMessage result={result} />
      </div>
      {lines.length === 0 ? (
        <div className="mt-4 bg-sand p-8 md:p-12">
          <p className="text-lg">Your cart is empty.</p>
          <ButtonLink href="/shop" className="mt-6">
            Shop the collection
          </ButtonLink>
        </div>
      ) : (
        <ul className="border-t border-line">
          {lines.map((line) => (
            <Line
              key={line.variantId}
              line={line}
              onQuantity={(quantity) =>
                change({ action: setQuantityAction, form: toForm({ variantId: line.variantId, quantity }) })
              }
              onRemove={() => change({ action: removeItemAction, form: toForm({ variantId: line.variantId }) })}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
