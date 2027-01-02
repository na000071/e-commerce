"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import {
  codeInput,
  forgotPasswordInput,
  resetPasswordInput,
  signInInput,
  signUpInput,
  tokenInput,
} from "@/lib/account-input";
import type { ActionResult } from "@/lib/action-result";
import { safePath } from "@/lib/safe-path";
import * as accounts from "@/server/auth/accounts";
import { authHeaders } from "@/server/auth/session";
import { claimGuestCart } from "@/server/cart/cart-owner";
import { canSendEmail } from "@/server/email/send-email";
import { AppError } from "@/server/errors";
import { clientKey, enforceRateLimit, privateKey } from "@/server/rate-limit";
import { runAction } from "@/server/run-action";
import { parseInput } from "@/server/validation";
import { reportError } from "@/server/report-error";

const minute = 60;
const hour = 60 * minute;

/** Limits emails sent by one visitor, and to one address, so nobody can flood an inbox. */
async function limitEmails(email: string) {
  if (!canSendEmail) throw new AppError("CONFLICT", "This isn’t available yet.");
  await enforceRateLimit(`email-by:${await clientKey()}`, 10, hour);
  await enforceRateLimit(`email-to:${privateKey(email)}`, 5, hour);
}

export async function signUpAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction("Check your inbox. We’ve sent you an email with the next step.", async () => {
    const input = parseInput(signUpInput, Object.fromEntries(form));
    await limitEmails(input.email);
    await accounts.signUp(input);
  });
}

export async function signInAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  let needsCode = false;
  const result = await runAction("", async () => {
    const input = parseInput(signInInput, Object.fromEntries(form));
    // Slows password guessing, by one visitor and against one account from many places.
    await enforceRateLimit(`sign-in-by:${await clientKey()}`, 20, 15 * minute);
    await enforceRateLimit(`sign-in-to:${privateKey(input.email)}`, 50, hour);
    const userId = await accounts.signIn(input, await authHeaders());
    if (userId) await claimGuestCart(userId);
    else needsCode = true;
  });
  if (!result.ok) return result;
  if (needsCode) redirect(`/sign-in/code?next=${encodeURIComponent(safePath(form.get("next")))}`);
  revalidatePath("/", "layout");
  redirect(safePath(form.get("next")));
}

/** The second step, for accounts with an authenticator app. */
export async function signInCodeAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const result = await runAction("", async () => {
    const { code } = parseInput(codeInput, Object.fromEntries(form));
    // On top of the lock after repeated wrong codes for one account.
    await enforceRateLimit(`sign-in-code:${await clientKey()}`, 20, 15 * minute);
    await claimGuestCart(await accounts.signInWithCode(code, await authHeaders()));
  });
  if (!result.ok) return result;
  revalidatePath("/", "layout");
  redirect(safePath(form.get("next")));
}

export async function confirmEmailAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const result = await runAction("", async () => {
    const { token } = parseInput(tokenInput, Object.fromEntries(form));
    await accounts.confirmEmailAddress(token);
  });
  if (!result.ok) return result;
  redirect("/sign-in?notice=confirmed");
}

export async function forgotPasswordAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  return runAction("If that email has an account, a link to choose a new password is on its way.", async () => {
    const { email } = parseInput(forgotPasswordInput, Object.fromEntries(form));
    await limitEmails(email);
    // Done after replying, so the time taken does not reveal whether the account exists.
    after(async () => {
      try {
        await accounts.requestPasswordReset(email);
      } catch (error) {
        reportError("Could not send a password reset", error);
      }
    });
  });
}

export async function resetPasswordAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const result = await runAction("", async () => {
    const { token, newPassword } = parseInput(resetPasswordInput, Object.fromEntries(form));
    await accounts.resetPassword(token, newPassword);
  });
  if (!result.ok) return result;
  redirect("/sign-in?notice=password-changed");
}
