"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { addressInput, changePasswordInput, nameInput } from "@/lib/account-input";
import type { ActionResult } from "@/lib/action-result";
import * as addresses from "@/server/account/addresses";
import * as accounts from "@/server/auth/accounts";
import { authHeaders, requireUser } from "@/server/auth/session";
import { enforceRateLimit } from "@/server/rate-limit";
import { runAction } from "@/server/run-action";
import { parseInput } from "@/server/validation";

/** Each action finds the customer from their session. Forms never say whose account to change. */

const refresh = () => revalidatePath("/account", "layout");
const idInput = z.object({ id: z.string().min(1).max(64) });

export async function changeNameAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  await requireUser("/account");
  return runAction(
    "Your name is saved.",
    async () => accounts.changeName(parseInput(nameInput, Object.fromEntries(form)).name, await authHeaders()),
    refresh,
  );
}

export async function changePasswordAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser("/account");
  return runAction("Your password is changed, and your other devices are signed out.", async () => {
    const input = parseInput(changePasswordInput, Object.fromEntries(form));
    await enforceRateLimit(`change-password:${user.id}`, 10, 15 * 60);
    await accounts.changePassword(input, await authHeaders());
  });
}

export async function saveAddressAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser("/account/addresses");
  const result = await runAction("", async () => {
    const input = parseInput(addressInput, Object.fromEntries(form));
    if (form.has("id")) {
      await addresses.updateAddress(user.id, parseInput(idInput, Object.fromEntries(form)).id, input);
    } else {
      await addresses.createAddress(user.id, input);
    }
  });
  if (!result.ok) return result;
  refresh();
  redirect("/account/addresses");
}

export async function setDefaultAddressAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser("/account/addresses");
  return runAction(
    "Your default address is changed.",
    async () => addresses.setDefaultAddress(user.id, parseInput(idInput, Object.fromEntries(form)).id),
    refresh,
  );
}

export async function removeAddressAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser("/account/addresses");
  return runAction(
    "Address removed.",
    async () => addresses.removeAddress(user.id, parseInput(idInput, Object.fromEntries(form)).id),
    refresh,
  );
}

export async function signOutAction(): Promise<void> {
  await accounts.signOut(await authHeaders());
  revalidatePath("/", "layout");
  redirect("/");
}
