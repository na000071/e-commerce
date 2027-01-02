import type { Metadata } from "next";
import { ChangePasswordForm, NameForm } from "@/components/account/account-forms";
import { AccountPage } from "@/components/account/account-page";
import { requireUser } from "@/server/auth/session";
import { changeNameAction, changePasswordAction } from "./actions";

export const metadata: Metadata = { title: "Your account" };

export default async function AccountDetailsPage() {
  const user = await requireUser("/account");
  return (
    <AccountPage title="Your details">
      <div className="grid max-w-md gap-12">
        <section aria-labelledby="profile-title">
          <h2 id="profile-title" className="mb-5 text-heading">
            Profile
          </h2>
          <p className="mb-5 break-words">
            <span className="block font-medium">Email</span>
            {user.email}
          </p>
          <NameForm name={user.name} action={changeNameAction} />
        </section>
        <section aria-labelledby="password-title" className="border-t border-line pt-10">
          <h2 id="password-title" className="mb-5 text-heading">
            Password
          </h2>
          <ChangePasswordForm email={user.email} action={changePasswordAction} />
        </section>
      </div>
    </AccountPage>
  );
}
