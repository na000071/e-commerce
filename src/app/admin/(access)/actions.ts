"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { encode } from "uqr";
import { codeInput, passwordInput } from "@/lib/account-input";
import type { ActionResult } from "@/lib/action-result";
import * as accounts from "@/server/auth/accounts";
import { authHeaders, requireAdminSetUp, requireUser } from "@/server/auth/session";
import { enforceRateLimit } from "@/server/rate-limit";
import { runAction } from "@/server/run-action";
import { parseInput } from "@/server/validation";

export type TwoStepSetUp = {
  /** The QR code as an SVG path on a square of `size` units. */
  qrPath: string;
  size: number;
  secret: string;
  backupCodes: string[];
};
export type SetUpResult = NonNullable<ActionResult> & { setUp?: TwoStepSetUp };

export async function startTwoStepAction(_previous: ActionResult, form: FormData): Promise<SetUpResult> {
  const user = await requireAdminSetUp();
  let setUp: TwoStepSetUp | undefined;
  const result = await runAction("", async () => {
    const { password } = parseInput(passwordInput, Object.fromEntries(form));
    await enforceRateLimit(`two-step-start:${user.id}`, 10, 15 * 60);
    const { appLink, backupCodes } = await accounts.startTwoStep(password, await authHeaders());
    const { data, size } = encode(appLink, { border: 2 });
    const qrPath = data.flatMap((row, y) => row.flatMap((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : []))).join("");
    setUp = { qrPath, size, backupCodes, secret: new URL(appLink).searchParams.get("secret") ?? "" };
  });
  return { ...result, setUp };
}

export async function confirmTwoStepAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireAdminSetUp();
  const result = await runAction("", async () => {
    const { code } = parseInput(codeInput, Object.fromEntries(form));
    await enforceRateLimit(`two-step-confirm:${user.id}`, 10, 15 * 60);
    await accounts.confirmTwoStep(user.id, code, await authHeaders());
  });
  if (!result.ok) return result;
  revalidatePath("/", "layout");
  redirect("/admin");
}

export async function signInAgainAction(): Promise<void> {
  const user = await requireUser("/admin");
  if (user.role !== "ADMIN") notFound();
  await accounts.signOut(await authHeaders());
  revalidatePath("/", "layout");
  redirect("/sign-in?next=/admin");
}
