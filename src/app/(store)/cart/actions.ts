"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { maxQuantityPerItem } from "@/lib/cart-limits";
import * as cart from "@/server/cart/cart";
import type { CartOwner } from "@/server/cart/cart";
import { ensureCartOwner, readCartOwner } from "@/server/cart/cart-owner";
import { AppError } from "@/server/errors";
import { clientKey, enforceRateLimit } from "@/server/rate-limit";
import { runAction } from "@/server/run-action";
import { parseInput } from "@/server/validation";

/**
 * Everything the browser can ask of the cart. It may only name a size, a quantity or a code:
 * prices, stock and discounts are always looked up on the server.
 */

const variantId = z.string().min(1).max(64);
const quantityMessage = `Choose a quantity from 1 to ${maxQuantityPerItem}.`;
const quantity = z.coerce
  .number(quantityMessage)
  .int(quantityMessage)
  .min(1, quantityMessage)
  .max(maxQuantityPerItem, quantityMessage);
const itemInput = z.object({ variantId, quantity });
const removeInput = z.object({ variantId });
const couponInput = z.object({ code: z.string().trim().min(1, "Enter a discount code.").max(40) });

/** Runs a change and refreshes every page, because the header shows the item count. */
async function run(successMessage: string, work: () => Promise<void>): Promise<ActionResult> {
  // After a refusal too, so the page shows current stock.
  const result = await runAction(successMessage, work, () => revalidatePath("/", "layout"));
  // These forms have one message, so show the exact problem in it.
  return { ...result, message: Object.values(result.fields ?? {})[0] ?? result.message };
}

async function requireCartOwner(): Promise<CartOwner> {
  const owner = await readCartOwner();
  if (!owner) throw new AppError("NOT_FOUND", "Your cart is empty.");
  return owner;
}

export async function addToCartAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  return run("Added to your cart.", async () => {
    const input = parseInput(itemInput, Object.fromEntries(form));
    await enforceRateLimit(`cart-add:${await clientKey()}`, 120, 60);
    await cart.addToCart(await ensureCartOwner(), input.variantId, input.quantity);
  });
}

export async function setQuantityAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  return run("Quantity updated.", async () => {
    const input = parseInput(itemInput, Object.fromEntries(form));
    await cart.setCartQuantity(await requireCartOwner(), input.variantId, input.quantity);
  });
}

export async function removeItemAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  return run("Item removed.", async () => {
    const input = parseInput(removeInput, Object.fromEntries(form));
    await cart.removeFromCart(await requireCartOwner(), input.variantId);
  });
}

export async function applyCouponAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  return run("Discount code applied.", async () => {
    const { code } = parseInput(couponInput, Object.fromEntries(form));
    const owner = await requireCartOwner();
    // Stops anyone guessing codes by trying thousands of them.
    await enforceRateLimit(`coupon:${await clientKey()}`, 20, 15 * 60);
    await cart.applyCoupon(owner, code);
  });
}

export async function removeCouponAction(): Promise<ActionResult> {
  return run("Discount code removed.", async () => cart.removeCoupon(await requireCartOwner()));
}
