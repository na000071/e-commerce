"use server";

import { adminAction } from "@/app/admin/admin-action";
import { withNotice } from "@/app/admin/notices";
import type { ActionResult } from "@/lib/action-result";
import { text, wholeNumber } from "@/lib/form-values";
import { toSlug } from "@/lib/slug";
import { createCategory, deleteCategory, updateCategory } from "@/server/catalog/manage-catalog";

export async function saveCategoryAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    const id = text(form, "id");
    const input = {
      name: text(form, "name"),
      slug: text(form, "slug") || toSlug(text(form, "name")),
      description: text(form, "description"),
      position: wholeNumber(form, "position"),
    };
    if (id) await updateCategory(actor, id, input);
    else await createCategory(actor, input);
    return withNotice("/admin/categories", id ? "saved" : "created");
  });
}

export async function deleteCategoryAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    await deleteCategory(actor, text(form, "id"));
    return withNotice("/admin/categories", "deleted");
  });
}
