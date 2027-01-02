"use server";

import { adminAction } from "@/app/admin/admin-action";
import { withNotice } from "@/app/admin/notices";
import type { ActionResult } from "@/lib/action-result";
import { cents, optional, rowCount, text, wholeNumber } from "@/lib/form-values";
import type { ShippingZoneInput } from "@/lib/shipping-input";
import { deleteZone, saveZone } from "@/server/shipping/manage-shipping";

export async function saveZoneAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    const id = text(form, "id") || null;
    await saveZone(actor, id, {
      name: text(form, "name"),
      // Anything but a known province is refused by the service.
      regions: form.getAll("regions").map(String) as ShippingZoneInput["regions"],
      rates: Array.from({ length: rowCount(form, "rates") }, (_, index) => {
        const field = (name: string) => `rates.${index}.${name}`;
        return {
          id: text(form, field("id")) || undefined,
          name: text(form, field("name")),
          priceCents: cents(form, field("priceCents")),
          freeOverCents: optional(form, field("freeOverCents"), cents),
          minDays: optional(form, field("minDays"), wholeNumber),
          maxDays: optional(form, field("maxDays"), wholeNumber),
          isActive: form.has(field("isActive")),
        };
      }),
    });
    return withNotice("/admin/delivery", id ? "saved" : "created");
  });
}

export async function deleteZoneAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    await deleteZone(actor, text(form, "id"));
    return withNotice("/admin/delivery", "deleted");
  });
}
