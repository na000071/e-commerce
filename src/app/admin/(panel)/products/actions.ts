"use server";

import { adminAction } from "@/app/admin/admin-action";
import { withNotice } from "@/app/admin/notices";
import type { ActionResult } from "@/lib/action-result";
import { maxImageBytes, type ProductInput } from "@/lib/catalog-input";
import { cents, optional, rowCount, text, wholeNumber } from "@/lib/form-values";
import { toSlug } from "@/lib/slug";
import * as catalog from "@/server/catalog/manage-catalog";
import * as images from "@/server/catalog/product-images";
import { AppError } from "@/server/errors";

const productPath = (id: string) => `/admin/products/${encodeURIComponent(id)}`;

function readProduct(form: FormData): ProductInput {
  return {
    name: text(form, "name"),
    slug: text(form, "slug") || toSlug(text(form, "name")),
    description: text(form, "description"),
    ingredients: text(form, "ingredients"),
    directions: text(form, "directions"),
    // Anything but a known status is refused by the service.
    status: text(form, "status") as ProductInput["status"],
    isFeatured: form.has("isFeatured"),
    categoryId: text(form, "categoryId"),
    variants: Array.from({ length: rowCount(form, "variants") }, (_, index) => {
      const field = (name: string) => `variants.${index}.${name}`;
      return {
        id: text(form, field("id")) || undefined,
        name: text(form, field("name")),
        sku: text(form, field("sku")),
        priceCents: cents(form, field("priceCents")),
        weightGrams: optional(form, field("weightGrams"), wholeNumber),
        isActive: form.has(field("isActive")),
      };
    }),
  };
}

export async function createProductAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) =>
    withNotice(productPath(await catalog.createProduct(actor, readProduct(form))), "created"),
  );
}

export async function updateProductAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    const id = text(form, "id");
    await catalog.updateProduct(actor, id, readProduct(form));
    return withNotice(productPath(id), "saved");
  });
}

export async function archiveProductAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    const id = text(form, "id");
    await catalog.archiveProduct(actor, id);
    return withNotice(productPath(id), "archived");
  });
}

export async function deleteProductAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    await catalog.deleteProduct(actor, text(form, "id"));
    return withNotice("/admin/products", "deleted");
  });
}

export async function addImageAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    const productId = text(form, "productId");
    const file = form.get("file");
    if (!(file instanceof File) || !file.size || file.size > maxImageBytes) {
      throw new AppError("INVALID", "Some details need correcting.", { file: "Choose a picture under 4 MB." });
    }
    await images.addProductImage(actor, productId, {
      alt: text(form, "alt"),
      file: new Uint8Array(await file.arrayBuffer()),
    });
    return withNotice(productPath(productId), "image-added");
  });
}

export async function describeImageAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    await images.describeImage(actor, text(form, "id"), text(form, "alt"));
    return withNotice(productPath(text(form, "productId")), "saved");
  });
}

export async function makeMainImageAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    await images.makeMainImage(actor, text(form, "id"));
    return withNotice(productPath(text(form, "productId")), "image-main");
  });
}

export async function removeImageAction(_previous: ActionResult, form: FormData) {
  return adminAction(async (actor) => {
    await images.removeProductImage(actor, text(form, "id"));
    return withNotice(productPath(text(form, "productId")), "image-removed");
  });
}
