import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { AddressForm } from "@/components/account/address-form";
import { requireUser } from "@/server/auth/session";
import { saveAddressAction } from "../../actions";

export const metadata: Metadata = { title: "Add an address" };

export default async function NewAddressPage() {
  await requireUser("/account/addresses/new");
  return (
    <AccountPage title="Add an address">
      <AddressForm action={saveAddressAction} />
    </AccountPage>
  );
}
