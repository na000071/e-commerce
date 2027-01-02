import { SelectField, TextField } from "@/components/ui/field";
import { provinces } from "@/lib/canada";
import type { SavedAddress } from "@/server/account/addresses";

/** A Canadian delivery address, used by saved addresses and checkout. */
export function AddressFields({
  address,
  fieldError,
  onRegionChange,
}: {
  address?: SavedAddress;
  fieldError: (name: string) => string | undefined;
  onRegionChange?: (region: string) => void;
}) {
  return (
    <>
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
          onChange={(event) => onRegionChange?.(event.target.value)}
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
    </>
  );
}
