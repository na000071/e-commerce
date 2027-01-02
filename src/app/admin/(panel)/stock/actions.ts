"use server";

import { adminAction } from "@/app/admin/admin-action";
import { withNotice } from "@/app/admin/notices";
import type { ActionResult } from "@/lib/action-result";
import type { StockAdjustmentInput } from "@/lib/catalog-input";
import { text, wholeNumber } from "@/lib/form-values";
import { adjustStock, setLowStockThreshold } from "@/server/catalog/manage-catalog";

const stockPath = (id: string) => `/admin/stock/${encodeURIComponent(id)}`;

export async function adjustStockAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    const variantId = text(form, "variantId");
    await adjustStock(actor, {
      variantId,
      delta: wholeNumber(form, "delta"),
      // Anything but a known reason is refused by the service.
      reason: text(form, "reason") as StockAdjustmentInput["reason"],
      note: text(form, "note") || undefined,
    });
    return withNotice(stockPath(variantId), "stock");
  });
}

export async function setLowStockAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    const variantId = text(form, "variantId");
    await setLowStockThreshold(actor, { variantId, lowStockThreshold: wholeNumber(form, "lowStockThreshold") });
    return withNotice(stockPath(variantId), "saved");
  });
}
