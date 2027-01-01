import "server-only";
import { isAPIError } from "better-auth/api";
import type { z } from "zod";
import type { changePasswordInput, signInInput, signUpInput } from "@/lib/account-input";
import { AppError } from "@/server/errors";
import { auth, sendNotice } from "./auth";

/** Everything a person can do with their sign-in. `headers` carries their session cookie. */

const expired = () => new AppError("CONFLICT", "This link has expired or was already used. Please ask for a new one.");

const problems: Record<string, () => AppError> = {
  INVALID_EMAIL_OR_PASSWORD: () => new AppError("INVALID", "That email and password don’t match an account."),
  EMAIL_NOT_VERIFIED: () =>
    new AppError("FORBIDDEN", "Please confirm your email first. We’ve sent a new link to your inbox."),
  INVALID_PASSWORD: () =>
    new AppError("INVALID", "Some details need correcting.", {
      currentPassword: "This isn’t your current password.",
    }),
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

export async function signIn(input: z.output<typeof signInInput>, headers: Headers): Promise<{ userId: string }> {
  const { email, password } = input;
  const { user } = await withMessages(auth.api.signInEmail({ body: { email, password }, headers }));
  return { userId: user.id };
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
