import "server-only";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { betterAuth } from "better-auth/minimal";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins/two-factor";
import { site } from "@/content/site";
import { env } from "@/env";
import { maxPasswordLength, minPasswordLength } from "@/lib/password-rules";
import { db } from "@/server/db";
import {
  accountExistsEmail,
  confirmEmail,
  passwordChangedEmail,
  resetPasswordEmail,
} from "@/server/email/account-emails";
import { sendEmail } from "@/server/email/send-email";
import { reportError } from "@/server/report-error";

/**
 * Better Auth stores accounts, checks passwords (kept only as scrypt hashes) and issues sessions.
 *
 * It is used only through accounts.ts and session.ts. Its own web addresses under /api/auth are
 * deliberately not published: they would skip our validation and attempt limits.
 */
export const auth = betterAuth({
  appName: site.name,
  baseURL: env.SITE_URL,
  secret: env.AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql", transaction: true }),
  telemetry: { enabled: false },
  // Wrong passwords are everyday events, not problems to report.
  logger: { level: "error" },
  advanced: {
    cookiePrefix: "kanz",
    useSecureCookies: process.env.NODE_ENV === "production",
    // The database creates ids, and visitors' network addresses are not kept.
    database: { generateId: false },
    ipAddress: { disableIpTracking: true },
  },
  user: {
    additionalFields: {
      // input: false means no form can ever set it.
      role: { type: ["CUSTOMER", "ADMIN"], input: false, required: false },
    },
  },
  // A fixed length, so reading a page never has to renew a cookie, which Next.js does not allow.
  session: { expiresIn: 30 * 24 * 60 * 60, disableSessionRefresh: true },
  verification: { storeIdentifier: "hashed" },
  emailAndPassword: {
    enabled: true,
    minPasswordLength,
    maxPasswordLength,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 60 * 60,
    sendResetPassword: ({ user, token }) => sendEmail(resetPasswordEmail(user.email, token)),
    onExistingUserSignUp: ({ user }) => sendEmail(accountExistsEmail(user.email)),
    async onPasswordReset({ user }) {
      // The link was sent to this address, so using it also proves the address is theirs.
      await db.user.update({ where: { id: user.id }, data: { emailVerified: true } });
      await sendNotice(user.email);
    },
  },
  emailVerification: {
    expiresIn: 60 * 60,
    sendOnSignUp: true,
    sendOnSignIn: true,
    sendVerificationEmail: ({ user, token }) => sendEmail(confirmEmail(user.email, token)),
  },
  plugins: [
    // Codes from an authenticator app. Ten wrong ones lock the second step for 15 minutes.
    twoFactor({ issuer: site.name }),
    // Must stay last: it passes Better Auth's cookies on to Next.js.
    nextCookies(),
  ],
});

/** The password is already changed, so a failed notice must not look like a failed change. */
export async function sendNotice(email: string): Promise<void> {
  try {
    await sendEmail(passwordChangedEmail(email));
  } catch (error) {
    reportError("Could not send the password change notice", error);
  }
}
