import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/components/account/auth-forms";
import { AuthPage } from "@/components/account/auth-page";
import { resetPasswordAction } from "../actions";

// The address holds a secret link, so it is never passed on to other pages.
export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  if (typeof token !== "string") redirect("/forgot-password");
  return (
    <AuthPage title="Choose a new password" intro="This signs you out on every device.">
      <ResetPasswordForm action={resetPasswordAction} token={token} />
    </AuthPage>
  );
}
