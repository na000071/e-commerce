"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { checkoutInput, guestInput } from "@/lib/checkout-input";
import { getCurrentUser } from "@/server/auth/session";
import { readCartOwner } from "@/server/cart/cart-owner";
import { startCheckout } from "@/server/checkout/checkout";
import { isCheckoutOpen } from "@/server/checkout/stripe";
import { AppError } from "@/server/errors";
import { clientKey, enforceRateLimit } from "@/server/rate-limit";
import { runAction } from "@/server/run-action";
import { parseInput } from "@/server/validation";

export async function startCheckoutAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  let nextPage = "/cart";
  const result = await runAction(
    "",
    async () => {
      if (!isCheckoutOpen) throw new AppError("CONFLICT", "Checkout isn’t open yet.");
      const user = await getCurrentUser();
      const values = Object.fromEntries(form);
      // An account's email comes from the session, whatever the form says.
      const input = user
        ? { ...parseInput(checkoutInput, values), email: user.email }
        : parseInput(checkoutInput.extend(guestInput.shape), values);
      const owner = await readCartOwner();
      if (!owner) throw new AppError("CONFLICT", "Your cart is empty.");
      // Each attempt holds stock, so nobody may start them endlessly.
      await enforceRateLimit(`checkout:${await clientKey()}`, 10, 15 * 60);
      nextPage = await startCheckout(owner, input.email, input);
    },
    // Shows current prices and stock after a refusal.
    () => revalidatePath("/", "layout"),
  );
  if (!result.ok) return result;
  redirect(nextPage);
}
