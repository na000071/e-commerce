import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { AddressList } from "@/components/account/address-list";
import { ButtonLink } from "@/components/ui/button";
import { listAddresses } from "@/server/account/addresses";
import { requireUser } from "@/server/auth/session";
import { removeAddressAction, setDefaultAddressAction } from "../actions";

export const metadata: Metadata = { title: "Your addresses" };

export default async function AddressesPage() {
  const user = await requireUser("/account/addresses");
  return (
    <AccountPage title="Your addresses">
      <AddressList
        addresses={await listAddresses(user.id)}
        setDefaultAction={setDefaultAddressAction}
        removeAction={removeAddressAction}
      />
      <ButtonLink href="/account/addresses/new" className="mt-8">
        Add an address
      </ButtonLink>
    </AccountPage>
  );
}
