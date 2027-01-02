import type { Metadata } from "next";
import { AdminLink, AdminPage } from "@/components/admin/admin-page";
import { ProductForm } from "@/components/admin/product-form";
import { requireAdminUser } from "@/server/auth/session";
import { listAllCategories } from "@/server/catalog/browse-catalog";
import { createProductAction } from "../actions";

export const metadata: Metadata = { title: "Add a product" };

export default async function NewProductPage() {
  const categories = await listAllCategories(await requireAdminUser());
  return (
    <AdminPage title="Add a product" back={{ label: "products", href: "/admin/products" }}>
      {categories.length ? (
        <>
          <p className="mb-8 max-w-prose">You can add pictures and stock once the product is created.</p>
          <ProductForm categories={categories.map(({ id, name }) => ({ id, name }))} action={createProductAction} />
        </>
      ) : (
        <p>
          Every product needs a category. <AdminLink href="/admin/categories/new">Add a category first</AdminLink>.
        </p>
      )}
    </AdminPage>
  );
}
