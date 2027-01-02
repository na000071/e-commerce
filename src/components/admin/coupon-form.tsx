import { CheckboxField } from "@/components/ui/field";
import type { Coupon } from "@/generated/prisma/client";
import { toPriceField } from "@/lib/form-values";
import { addDays, shopDay } from "@/lib/shop-time";
import type { FormAction } from "@/lib/use-form-action";
import { ActionForm, FormSelect, FormText } from "./action-form";

export function CouponForm({ coupon, action }: { coupon?: Coupon; action: FormAction }) {
  return (
    <ActionForm action={action} submitLabel={coupon ? "Save code" : "Create code"} className="max-w-2xl">
      {coupon && <input type="hidden" name="id" value={coupon.id} />}
      <div className="grid w-full gap-5 sm:grid-cols-2">
        <FormText
          label="Code"
          name="code"
          required
          maxLength={30}
          autoCapitalize="characters"
          autoComplete="off"
          hint="What customers type in their cart."
          defaultValue={coupon?.code}
        />
        <FormSelect label="Kind" name="type" hint="Fill in the matching box below." defaultValue={coupon?.type}>
          <option value="PERCENT">A percentage off</option>
          <option value="FIXED_AMOUNT">An amount off</option>
        </FormSelect>
        <FormText label="Percentage off" name="percentOff" inputMode="numeric" defaultValue={coupon?.percentOff ?? ""} />
        <FormText
          label="Amount off in dollars"
          name="amountOffCents"
          inputMode="decimal"
          defaultValue={toPriceField(coupon?.amountOffCents)}
        />
        <FormText
          label="Smallest subtotal (optional)"
          name="minSubtotalCents"
          inputMode="decimal"
          defaultValue={coupon?.minSubtotalCents ? toPriceField(coupon.minSubtotalCents) : ""}
        />
        <div className="hidden sm:block" />
        <FormText
          label="First day (optional)"
          name="firstDay"
          type="date"
          defaultValue={coupon?.startsAt ? shopDay(coupon.startsAt) : ""}
        />
        <FormText
          label="Last day (optional)"
          name="lastDay"
          type="date"
          // Stored as the moment after the last day ends.
          defaultValue={coupon?.endsAt ? addDays(shopDay(coupon.endsAt), -1) : ""}
        />
        <FormText
          label="Total uses (optional)"
          name="maxRedemptions"
          inputMode="numeric"
          defaultValue={coupon?.maxRedemptions ?? ""}
        />
        <FormText
          label="Uses per customer (optional)"
          name="maxPerCustomer"
          inputMode="numeric"
          defaultValue={coupon?.maxPerCustomer ?? ""}
        />
      </div>
      <CheckboxField label="Switched on" name="isActive" defaultChecked={coupon?.isActive ?? true} />
    </ActionForm>
  );
}
