import "server-only";
import { site } from "@/content/site";
import { env } from "@/env";
import type { Email } from "./send-email";

/**
 * These never include the name typed at sign-up: anyone can enter a stranger's email address,
 * and must not be able to put their own words in a message we send.
 */

function link(path: string, token?: string): string {
  const url = new URL(path, env.SITE_URL);
  if (token) url.searchParams.set("token", token);
  return url.href;
}

export function confirmEmail(to: string, token: string): Email {
  return {
    to,
    subject: `Confirm your email for ${site.name}`,
    text: `Confirm your email address to finish creating your ${site.name} account:

${link("/confirm-email", token)}

The link works for one hour. If you didn't create an account, you can ignore this email.`,
  };
}

export function resetPasswordEmail(to: string, token: string): Email {
  return {
    to,
    subject: `Reset your ${site.name} password`,
    text: `Choose a new password for your ${site.name} account:

${link("/reset-password", token)}

The link works once, for one hour. If you didn't ask for it, you can ignore this email and your password stays the same.`,
  };
}

export function accountExistsEmail(to: string): Email {
  return {
    to,
    subject: `You already have a ${site.name} account`,
    text: `Someone, probably you, tried to create a ${site.name} account with this email address. You already have one.

Sign in: ${link("/sign-in")}
Choose a new password: ${link("/forgot-password")}

If this wasn't you, you can ignore this email. Nothing has changed.`,
  };
}

export function passwordChangedEmail(to: string): Email {
  return {
    to,
    subject: `Your ${site.name} password was changed`,
    text: `The password for your ${site.name} account was just changed, and every other device was signed out.

If this wasn't you, choose a new password now: ${link("/forgot-password")}`,
  };
}
