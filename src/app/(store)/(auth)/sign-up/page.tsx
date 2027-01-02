import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/account/auth-forms";
import { AccountsClosed, AuthPage } from "@/components/account/auth-page";
import { Link } from "@/components/ui/link";
import { getCurrentUser } from "@/server/auth/session";
import { canSendEmail } from "@/server/email/send-email";
import { signUpAction } from "../actions";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignUpPage() {
  if (await getCurrentUser()) redirect("/account");
  return (
    <AuthPage
      title="Create an account"
      intro={
        <p>
          Already have one?{" "}
          <Link href="/sign-in" className="text-brown underline underline-offset-4">
            Sign in
          </Link>
        </p>
      }
    >
      {canSendEmail ? <SignUpForm action={signUpAction} /> : <AccountsClosed />}
      <p className="mt-6 text-sm">
        See our{" "}
        <Link href="/privacy" className="underline underline-offset-4">
          privacy policy
        </Link>{" "}
        for how we use your details.
      </p>
    </AuthPage>
  );
}
