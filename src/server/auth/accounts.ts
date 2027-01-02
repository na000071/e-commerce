import "server-only";
import { isAPIError } from "better-auth/api";
import type { z } from "zod";
import type { changePasswordInput, signInInput, signUpInput } from "@/lib/account-input";
import { db } from "@/server/db";
import { AppError } from "@/server/errors";
import { auth, sendNotice } from "./auth";

/** Everything a person can do with their sign-in. `headers` carries their session cookie. */

const expired = () => new AppError("CONFLICT", "This link has expired or was already used. Please ask for a new one.");

const wrongCode = () =>
  new AppError("INVALID", "Some details need correcting.", {
    code: "That code isn’t right. Codes from the app change every 30 seconds.",
  });

const problems: Record<string, () => AppError> = {
  INVALID_EMAIL_OR_PASSWORD: () => new AppError("INVALID", "That email and password don’t match an account."),
  EMAIL_NOT_VERIFIED: () =>
    new AppError("FORBIDDEN", "Please confirm your email first. We’ve sent a new link to your inbox."),
  INVALID_PASSWORD: () =>
    new AppError("INVALID", "Some details need correcting.", {
      currentPassword: "This isn’t your current password.",
    }),
  INVALID_CODE: () => wrongCode(),
  INVALID_BACKUP_CODE: () => wrongCode(),
  INVALID_TWO_FACTOR_COOKIE: () => new AppError("CONFLICT", "This took too long. Please sign in again."),
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: () => new AppError("CONFLICT", "Too many wrong codes. Please sign in again."),
  ACCOUNT_TEMPORARILY_LOCKED: () =>
    new AppError("RATE_LIMITED", "Too many wrong codes. Please wait 15 minutes and try again."),
  INVALID_TOKEN: expired,
  TOKEN_EXPIRED: expired,
};

/** Turns Better Auth's expected refusals into our own messages. */
async function withMessages<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    const code = isAPIError(error) ? error.body?.code : undefined;
    throw (code && problems[code]?.()) || error;
  }
}

/** Looks the same whether or not the email already has an account. Its owner is told by email. */
export async function signUp({ name, email, password }: z.output<typeof signUpInput>): Promise<void> {
  await withMessages(auth.api.signUpEmail({ body: { name, email, password } }));
}

export async function confirmEmailAddress(token: string): Promise<void> {
  await withMessages(auth.api.verifyEmail({ query: { token } }));
}

/** Returns null when a code from their authenticator app is still needed. */
export async function signIn(input: z.output<typeof signInInput>, headers: Headers): Promise<string | null> {
  const { email, password } = input;
  const result = await withMessages(auth.api.signInEmail({ body: { email, password }, headers }));
  return "twoFactorRedirect" in result ? null : result.user.id;
}

/** Finishes signing in with a code from the app, or one of the backup codes. */
export async function signInWithCode(code: string, headers: Headers): Promise<string> {
  const check = /^\d{6}$/.test(code) ? auth.api.verifyTOTP : auth.api.verifyBackupCode;
  const { user } = await withMessages(check({ body: { code }, headers }));
  return user.id;
}

/** Starts the second sign-in step. It only counts once confirmTwoStep has seen a right code. */
export async function startTwoStep(
  password: string,
  headers: Headers,
): Promise<{ appLink: string; backupCodes: string[] }> {
  const result = await withMessages(auth.api.enableTwoFactor({ body: { password }, headers }));
  if (!("totpURI" in result)) throw new Error("The authenticator app could not be set up.");
  return { appLink: result.totpURI, backupCodes: result.backupCodes };
}

/** Signs out every other device, because those never gave a code. This one gets a new session. */
export async function confirmTwoStep(userId: string, code: string, headers: Headers): Promise<void> {
  const before = await db.session.findMany({ where: { userId }, select: { id: true } });
  await withMessages(auth.api.verifyTOTP({ body: { code }, headers }));
  await db.session.deleteMany({ where: { id: { in: before.map(({ id }) => id) } } });
}

export async function signOut(headers: Headers): Promise<void> {
  await auth.api.signOut({ headers });
}

export async function requestPasswordReset(email: string): Promise<void> {
  await auth.api.requestPasswordReset({ body: { email } });
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  await withMessages(auth.api.resetPassword({ body: { token, newPassword } }));
}

export async function changeName(name: string, headers: Headers): Promise<void> {
  await auth.api.updateUser({ body: { name }, headers });
}

/** Signs out every other device. */
export async function changePassword(input: z.output<typeof changePasswordInput>, headers: Headers): Promise<void> {
  const { user } = await withMessages(
    auth.api.changePassword({ body: { ...input, revokeOtherSessions: true }, headers }),
  );
  await sendNotice(user.email);
}
