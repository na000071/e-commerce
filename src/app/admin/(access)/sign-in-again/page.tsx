import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AuthPage } from "@/components/account/auth-page";
import { Button } from "@/components/ui/button";
import { isAdminSessionOld, requireUser } from "@/server/auth/session";
import { signInAgainAction } from "../actions";

export const metadata: Metadata = { title: "Sign in again" };

export default async function SignInAgainPage() {
  const user = await requireUser("/admin");
  if (user.role !== "ADMIN") notFound();
  if (!isAdminSessionOld(user)) redirect("/admin");
  return (
    <AuthPage title="Sign in again" intro={<p>The admin area closes after 12 hours, to protect the shop.</p>}>
      <form action={signInAgainAction}>
        <Button type="submit">Sign in again</Button>
      </form>
    </AuthPage>
  );
}
