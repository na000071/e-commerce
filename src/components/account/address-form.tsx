"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { provinces } from "@/lib/canada";
import { useFormAction, type FormAction } from "@/lib/use-form-action";
import type { SavedAddress } from "@/server/account/addresses";

export function AddressForm({ address, action }: { address?: SavedAddress; action: FormAction }) {
  const { formProps, fieldError, isPending, result } = useFormAction(action);
  return (
    <form {...formProps} className="grid max-w-xl gap-5">
      {address && <input type="hidden" name="id" value={address.id} />}
      <TextField
        label="Full name"
        name="fullName"
        autoComplete="name"
        defaultValue={address?.fullName}
        required
        error={fieldError("fullName")}
      />
      <TextField
        label="Street address"
        name="line1"
        autoComplete="address-line1"
        defaultValue={address?.line1}
        required
        error={fieldError("line1")}
      />
      <TextField
        label="Apartment, suite or unit (optional)"
        name="line2"
        autoComplete="address-line2"
        defaultValue={address?.line2 ?? ""}
        error={fieldError("line2")}
      />
      <TextField
        label="City or town"
        name="city"
        autoComplete="address-level2"
        defaultValue={address?.city}
        required
        error={fieldError("city")}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField
          label="Province or territory"
          name="region"
          autoComplete="address-level1"
          defaultValue={address?.region ?? ""}
          required
          error={fieldError("region")}
        >
          <option value="" disabled>
            Choose one
          </option>
          {provinces.map(({ code, name }) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Postal code"
          name="postalCode"
          autoComplete="postal-code"
          autoCapitalize="characters"
          defaultValue={address?.postalCode}
          required
          error={fieldError("postalCode")}
        />
      </div>
      <TextField
        label="Phone (optional)"
        name="phone"
        type="tel"
        autoComplete="tel"
        defaultValue={address?.phone ?? ""}
        error={fieldError("phone")}
      />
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
