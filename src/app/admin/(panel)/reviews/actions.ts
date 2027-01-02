"use server";

import { adminAction } from "@/app/admin/admin-action";
import { withNotice } from "@/app/admin/notices";
import type { ActionResult } from "@/lib/action-result";
import { text } from "@/lib/form-values";
import { decideReview, deleteReview } from "@/server/reviews/reviews";

export async function approveReviewAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    await decideReview(actor, text(form, "id"), "APPROVED");
    return withNotice("/admin/reviews", "approved");
  });
}

export async function rejectReviewAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    await decideReview(actor, text(form, "id"), "REJECTED");
    return withNotice("/admin/reviews", "rejected");
  });
}

export async function deleteReviewAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    await deleteReview(actor, text(form, "id"));
    return withNotice("/admin/reviews", "deleted");
  });
}
