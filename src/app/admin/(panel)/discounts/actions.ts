"use server";

import { adminAction } from "@/app/admin/admin-action";
import { withNotice } from "@/app/admin/notices";
import type { ActionResult } from "@/lib/action-result";
import type { CouponInput } from "@/lib/coupon-input";
import { cents, optional, text, wholeNumber } from "@/lib/form-values";
import { deleteCoupon, saveCoupon } from "@/server/cart/manage-coupons";

export async function saveCouponAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    const id = text(form, "id") || null;
    await saveCoupon(actor, id, {
      code: text(form, "code"),
      // Anything but a known kind is refused by the service.
      type: text(form, "type") as CouponInput["type"],
      percentOff: optional(form, "percentOff", wholeNumber),
      amountOffCents: optional(form, "amountOffCents", cents),
      minSubtotalCents: optional(form, "minSubtotalCents", cents) ?? 0,
      firstDay: text(form, "firstDay") || null,
      lastDay: text(form, "lastDay") || null,
      maxRedemptions: optional(form, "maxRedemptions", wholeNumber),
      maxPerCustomer: optional(form, "maxPerCustomer", wholeNumber),
      isActive: form.has("isActive"),
    });
    return withNotice("/admin/discounts", id ? "saved" : "created");
  });
}

export async function deleteCouponAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    await deleteCoupon(actor, text(form, "id"));
    return withNotice("/admin/discounts", "deleted");
  });
}
