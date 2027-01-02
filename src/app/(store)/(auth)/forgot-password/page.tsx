import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/account/auth-forms";
import { AccountsClosed, AuthPage } from "@/components/account/auth-page";
import { canSendEmail } from "@/server/email/send-email";
import { forgotPasswordAction } from "../actions";

export const metadata: Metadata = { title: "Forgot your password?" };

export default function ForgotPasswordPage() {
  return (
    <AuthPage title="Forgot your password?" intro="Enter your email and we’ll send you a link to choose a new one.">
      {canSendEmail ? <ForgotPasswordForm action={forgotPasswordAction} /> : <AccountsClosed />}
    </AuthPage>
  );
}
