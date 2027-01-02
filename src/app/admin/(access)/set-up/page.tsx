import type { Metadata } from "next";
import { AuthPage } from "@/components/account/auth-page";
import { TwoStepSetUpForm } from "@/components/admin/two-step-set-up";
import { requireAdminSetUp } from "@/server/auth/session";
import { confirmTwoStepAction, startTwoStepAction } from "../actions";

export const metadata: Metadata = { title: "Protect your account" };

export default async function SetUpPage() {
  await requireAdminSetUp();
  return (
    <AuthPage
      title="Protect your account"
      intro={
        <p>
          The admin area shows customers’ details, so a password alone is not enough. You need an authenticator app on
          your phone, such as Google Authenticator, Microsoft Authenticator or 1Password.
        </p>
      }
    >
      <TwoStepSetUpForm start={startTwoStepAction} confirm={confirmTwoStepAction} />
    </AuthPage>
  );
}
