import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";
import type { Actor } from "./actor";

export type CurrentUser = Actor & { name: string; email: string };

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
  const { id, name, email, role } = session.user;
  return { id, name, email, role: role === "ADMIN" ? "ADMIN" : "CUSTOMER" };
});

/** For pages and actions that need an account. Call it in each one: a layout alone protects nothing. */
export async function requireUser(returnTo: string): Promise<CurrentUser> {
  return (await getCurrentUser()) ?? redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
}
