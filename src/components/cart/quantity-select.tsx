import type { ComponentProps } from "react";
import { SelectField } from "@/components/ui/field";
import { maxQuantityPerItem } from "@/lib/cart-limits";

const choices = Array.from({ length: maxQuantityPerItem }, (_, index) => index + 1);

export function QuantitySelect(props: Omit<ComponentProps<typeof SelectField>, "label" | "children">) {
  return (
    <SelectField label="Quantity" name="quantity" {...props}>
      {choices.map((choice) => (
        <option key={choice} value={choice}>
          {choice}
        </option>
      ))}
    </SelectField>
  );
}
