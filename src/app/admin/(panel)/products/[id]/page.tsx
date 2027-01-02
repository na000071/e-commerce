import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { readNotice } from "@/app/admin/notices";
import { ActionForm, FormText } from "@/components/admin/action-form";
import { AdminLink, AdminPage, Section } from "@/components/admin/admin-page";
import { ImageUpload } from "@/components/admin/image-upload";
import { ProductForm } from "@/components/admin/product-form";
import { maxProductImages } from "@/lib/catalog-input";
import { toPriceField } from "@/lib/form-values";
import { requireAdminUser } from "@/server/auth/session";
import { getProductForEditing, listAllCategories } from "@/server/catalog/browse-catalog";
import {
  addImageAction,
  archiveProductAction,
  deleteProductAction,
  describeImageAction,
  makeMainImageAction,
  removeImageAction,
  updateProductAction,
} from "../actions";

export const metadata: Metadata = { title: "Edit a product" };

export default async function EditProductPage({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  const user = await requireAdminUser();
  const [product, categories] = await Promise.all([
    getProductForEditing(user, (await params).id),
    listAllCategories(user),
  ]);
  if (!product) notFound();
  const notice = readNotice(await searchParams);
  const wasOrdered = product.variants.some(({ _count }) => _count.orderItems > 0);

  return (
    <AdminPage
      title={product.name}
      back={{ label: "products", href: "/admin/products" }}
      notice={notice}
      actions={product.status === "ACTIVE" && <AdminLink href={`/products/${product.slug}`}>See it in the shop</AdminLink>}
    >
      <div className="grid grid-cols-1 gap-12">
        <ProductForm
          // A new form after each change, so new sizes carry the ids they were given.
          key={product.updatedAt.toISOString()}
          categories={categories.map(({ id, name }) => ({ id, name }))}
          action={updateProductAction}
          product={{
            id: product.id,
            name: product.name,
            slug: product.slug,
            description: product.description,
            ingredients: product.ingredients,
            directions: product.directions,
            status: product.status,
            isFeatured: product.isFeatured,
            categoryId: product.categoryId,
            variants: product.variants.map((variant) => ({
              id: variant.id,
              name: variant.name,
              sku: variant.sku,
              price: toPriceField(variant.priceCents),
              weight: String(variant.weightGrams ?? ""),
              isActive: variant.isActive,
              wasSold: variant._count.orderItems > 0,
            })),
          }}
        />

        <Section title="Stock">
          <ul>
            {product.variants.map(({ id, name }) => (
              <li key={id}>
                <AdminLink href={`/admin/stock/${id}`} className="inline-block py-1.5">
                  Change stock: {name}
                </AdminLink>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Pictures">
          {product.images.length === 0 && <p className="mb-6">No pictures yet. The shop shows a drawing until you add one.</p>}
          <ul className="mb-8 grid gap-8 sm:grid-cols-2 xl:grid-cols-3">
            {product.images.map((image, index) => (
              <li key={image.id} className="grid content-start gap-4">
                <Image
                  src={image.url}
                  alt={image.alt}
                  width={320}
                  height={400}
                  className="aspect-[4/5] w-full bg-sand object-cover"
                />
                <ActionForm action={describeImageAction} submitLabel="Save description" variant="secondary">
                  <input type="hidden" name="id" value={image.id} />
                  <input type="hidden" name="productId" value={product.id} />
                  <FormText label={`Description of picture ${index + 1}`} name="alt" required maxLength={200} defaultValue={image.alt} />
                </ActionForm>
                {index === 0 ? (
                  <p className="font-medium">Main picture</p>
                ) : (
                  <ActionForm action={makeMainImageAction} submitLabel="Make main picture" variant="secondary">
                    <input type="hidden" name="id" value={image.id} />
                    <input type="hidden" name="productId" value={product.id} />
                  </ActionForm>
                )}
                <ActionForm
                  action={removeImageAction}
                  submitLabel={`Remove picture ${index + 1}`}
                  variant="secondary"
                  confirm="Remove this picture? This cannot be undone."
                >
                  <input type="hidden" name="id" value={image.id} />
                  <input type="hidden" name="productId" value={product.id} />
                </ActionForm>
              </li>
            ))}
          </ul>
          {product.images.length < maxProductImages && (
            <ImageUpload key={product.images.length} productId={product.id} action={addImageAction} />
          )}
        </Section>

        <Section title="Remove from the shop">
          <div className="flex flex-wrap gap-6">
            {product.status !== "ARCHIVED" && (
              <ActionForm action={archiveProductAction} submitLabel="Archive" variant="secondary" className="max-w-max">
                <input type="hidden" name="id" value={product.id} />
              </ActionForm>
            )}
            {wasOrdered ? (
              <p className="max-w-prose self-center">This product was ordered, so it is kept for the records.</p>
            ) : (
              <ActionForm
                action={deleteProductAction}
                submitLabel="Delete for good"
                variant="secondary"
                className="max-w-max"
                confirm={`Delete ${product.name}? This cannot be undone.`}
              >
                <input type="hidden" name="id" value={product.id} />
              </ActionForm>
            )}
          </div>
        </Section>
      </div>
    </AdminPage>
  );
}
