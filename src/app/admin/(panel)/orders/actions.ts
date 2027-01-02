"use server";

import { adminAction } from "@/app/admin/admin-action";
import { withNotice } from "@/app/admin/notices";
import type { ActionResult } from "@/lib/action-result";
import { cents, text, wholeNumber } from "@/lib/form-values";
import { refundOrder } from "@/server/checkout/refunds";
import * as orders from "@/server/orders/manage-orders";

const orderPath = (form: FormData) => `/admin/orders/${encodeURIComponent(text(form, "number"))}`;
const readShipment = (form: FormData) => ({
  carrier: text(form, "carrier"),
  trackingNumber: text(form, "trackingNumber"),
});

export async function startPreparingAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    await orders.startPreparing(actor, text(form, "id"));
    return withNotice(orderPath(form), "preparing");
  });
}

export async function shipOrderAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    const emailed = await orders.shipOrder(actor, text(form, "id"), readShipment(form));
    return withNotice(orderPath(form), emailed ? "shipped" : "shipped-no-email");
  });
}

export async function correctShipmentAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    const emailed = await orders.correctShipment(actor, text(form, "id"), readShipment(form));
    return withNotice(orderPath(form), emailed ? "tracking" : "tracking-no-email");
  });
}

export async function markDeliveredAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    await orders.markDelivered(actor, text(form, "id"));
    return withNotice(orderPath(form), "delivered");
  });
}

export async function cancelOrderAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    const emailed = await orders.cancelOrder(actor, text(form, "id"), form.has("returnToStock"));
    return withNotice(orderPath(form), emailed ? "cancelled" : "cancelled-no-email");
  });
}

export async function refundOrderAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    await refundOrder(actor, text(form, "id"), {
      amountCents: cents(form, "amount"),
      reason: text(form, "reason"),
      seenRefundedCents: wholeNumber(form, "seenRefundedCents"),
      requestId: text(form, "requestId"),
    });
    return withNotice(orderPath(form), "refunded");
  });
}
