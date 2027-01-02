"use client";

import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import { Link } from "@/components/ui/link";
import { useFormAction, type FormAction } from "@/lib/use-form-action";
import type { SavedAddress } from "@/server/account/addresses";
import { AddressFields } from "./address-fields";

export function AddressForm({ address, action }: { address?: SavedAddress; action: FormAction }) {
  const { formProps, fieldError, isPending, result } = useFormAction(action);
  return (
    <form {...formProps} className="grid max-w-xl gap-5">
      {address && <input type="hidden" name="id" value={address.id} />}
      <AddressFields address={address} fieldError={fieldError} />
      <div className="mt-1 flex flex-wrap items-center gap-6">
        <Button type="submit" disabled={isPending}>
          Save address
        </Button>
        <Link href="/account/addresses" className="py-3 underline underline-offset-4">
          Cancel
        </Link>
      </div>
      <FormMessage result={result} />
    </form>
  );
}
