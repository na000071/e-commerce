"use client";

import { startTransition, useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import type { ActionResult } from "@/lib/action-result";
import type { CartView } from "@/server/cart/cart";

export function CouponForm({
  coupon,
  applyAction,
  removeAction,
}: {
  coupon: CartView["coupon"];
  applyAction: (previous: ActionResult, form: FormData) => Promise<ActionResult>;
  removeAction: () => Promise<ActionResult>;
}) {
  const [result, submit, isPending] = useActionState(
    (previous: ActionResult, form: FormData | null) => (form ? applyAction(previous, form) : removeAction()),
    null,
  );

  return (
    <div>
      {coupon ? (
        <div>
          <div className="flex items-center justify-between gap-4">
            <p>
              Discount code <strong className="font-medium">{coupon.code}</strong>
            </p>
            <button
              type="button"
              disabled={isPending}
              onClick={() => startTransition(() => submit(null))}
              className="min-h-11 underline underline-offset-4"
            >
              Remove<span className="sr-only"> discount code</span>
            </button>
          </div>
          {coupon.problem && <p className="font-medium text-error">{coupon.problem}</p>}
        </div>
      ) : (
        <form
          // Handled here so a refused code stays in the box to be corrected.
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            startTransition(() => submit(form));
          }}
          className="flex items-end gap-3"
        >
          <div className="flex-1">
            <TextField label="Discount code" name="code" autoComplete="off" autoCapitalize="characters" maxLength={40} required />
          </div>
          <Button type="submit" variant="secondary" disabled={isPending}>
            Apply
          </Button>
        </form>
      )}
      <div className="mt-2">
        <FormMessage result={result} />
      </div>
    </div>
  );
}
