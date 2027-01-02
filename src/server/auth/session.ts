import "server-only";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";
import type { Actor } from "./actor";

export type CurrentUser = Actor & {
  name: string;
  email: string;
  hasTwoStep: boolean;
  signedInAt: Date;
};

/** Administrators sign in again after this long. */
const adminSessionHours = 12;

/** What Better Auth needs from the request. cookies() includes changes made earlier in it. */
export async function authHeaders(): Promise<Headers> {
  const [cookieStore, requestHeaders] = await Promise.all([cookies(), headers()]);
  return new Headers({
    cookie: cookieStore.toString(),
    "user-agent": requestHeaders.get("user-agent") ?? "",
  });
}

/** The signed-in person, read once per page. Visitors without a session cause no database query. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await authHeaders() });
  if (!session) return null;
  const { id, name, email, role, twoFactorEnabled } = session.user;
  return {
    id,
    name,
    email,
    role: role === "ADMIN" ? "ADMIN" : "CUSTOMER",
    hasTwoStep: twoFactorEnabled === true,
    signedInAt: new Date(session.session.createdAt),
  };
});

/** For pages and actions that need an account. Call it in each one: a layout alone protects nothing. */
export async function requireUser(returnTo: string): Promise<CurrentUser> {
  return (await getCurrentUser()) ?? redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
}

export const isAdminSessionOld = (user: CurrentUser) =>
  Date.now() - user.signedInAt.getTime() > adminSessionHours * 60 * 60 * 1000;

/**
 * For every admin page and action. Anyone else is told the page does not exist. Nothing opens
 * without the second sign-in step.
 */
export async function requireAdminUser(): Promise<CurrentUser> {
  const user = await requireUser("/admin");
  if (user.role !== "ADMIN") notFound();
  if (isAdminSessionOld(user)) redirect("/admin/sign-in-again");
  if (!user.hasTwoStep) redirect("/admin/set-up");
  return user;
}

/** For the page that sets up the second step, before the admin area opens for the first time. */
export async function requireAdminSetUp(): Promise<CurrentUser> {
  const user = await requireUser("/admin");
  if (user.role !== "ADMIN") notFound();
  if (isAdminSessionOld(user)) redirect("/admin/sign-in-again");
  if (user.hasTwoStep) redirect("/admin");
  return user;
}
