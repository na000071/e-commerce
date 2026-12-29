"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { maxQuantityPerItem } from "@/lib/cart-limits";
import * as cart from "@/server/cart/cart";
import { ensureCartKey, readCartKey } from "@/server/cart/cart-cookie";
import { AppError } from "@/server/errors";
import { clientKey, enforceRateLimit } from "@/server/rate-limit";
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

/** Runs a change, refreshes the page, and turns expected problems into messages. */
async function run(successMessage: string, work: () => Promise<void>): Promise<ActionResult> {
  let result: ActionResult;
  try {
    await work();
    result = { ok: true, message: successMessage };
  } catch (error) {
    if (error instanceof AppError) {
      result = { ok: false, message: Object.values(error.fields)[0] ?? error.message };
    } else {
      console.error("Cart change failed", error);
      return { ok: false, message: "Something went wrong on our side. Please try again." };
    }
  }
  // After a refusal too, so the page shows current stock. Includes the count in the header.
  revalidatePath("/", "layout");
  return result;
}

async function requireCartKey(): Promise<string> {
  const key = await readCartKey();
  if (!key) throw new AppError("NOT_FOUND", "Your cart is empty.");
  return key;
}

export async function addToCartAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  return run("Added to your cart.", async () => {
    const input = parseInput(itemInput, Object.fromEntries(form));
    await enforceRateLimit(`cart-add:${await clientKey()}`, 120, 60);
    await cart.addToCart(await ensureCartKey(), input.variantId, input.quantity);
  });
}

export async function setQuantityAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  return run("Quantity updated.", async () => {
    const input = parseInput(itemInput, Object.fromEntries(form));
    await cart.setCartQuantity(await requireCartKey(), input.variantId, input.quantity);
  });
}

export async function removeItemAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  return run("Item removed.", async () => {
    const input = parseInput(removeInput, Object.fromEntries(form));
    await cart.removeFromCart(await requireCartKey(), input.variantId);
  });
}

export async function applyCouponAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  return run("Discount code applied.", async () => {
    const { code } = parseInput(couponInput, Object.fromEntries(form));
    const key = await requireCartKey();
    // Stops anyone guessing codes by trying thousands of them.
    await enforceRateLimit(`coupon:${await clientKey()}`, 20, 15 * 60);
    await cart.applyCoupon(key, code);
  });
}

export async function removeCouponAction(): Promise<ActionResult> {
  return run("Discount code removed.", async () => cart.removeCoupon(await requireCartKey()));
}
