import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AccountPage } from "@/components/account/account-page";
import { AddressForm } from "@/components/account/address-form";
import { getAddress } from "@/server/account/addresses";
import { requireUser } from "@/server/auth/session";
import { saveAddressAction } from "../../actions";

export const metadata: Metadata = { title: "Edit address" };

export default async function EditAddressPage({ params }: PageProps<"/account/addresses/[id]">) {
  const { id } = await params;
  const user = await requireUser("/account/addresses");
  const address = await getAddress(user.id, id);
  if (!address) notFound();
  return (
    <AccountPage title="Edit address">
      <AddressForm address={address} action={saveAddressAction} />
    </AccountPage>
  );
}
