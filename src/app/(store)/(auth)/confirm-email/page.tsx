import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ConfirmEmailForm } from "@/components/account/auth-forms";
import { AuthPage } from "@/components/account/auth-page";
import { confirmEmailAction } from "../actions";

// The address holds a secret link, so it is never passed on to other pages.
export const metadata: Metadata = { title: "Confirm your email", referrer: "no-referrer" };

export default async function ConfirmEmailPage({ searchParams }: PageProps<"/confirm-email">) {
  const { token } = await searchParams;
  if (typeof token !== "string") redirect("/sign-in");
  return (
    <AuthPage title="Confirm your email" intro="One last step to finish creating your account.">
      <ConfirmEmailForm action={confirmEmailAction} token={token} />
    </AuthPage>
  );
}
