import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/admin-page";
import { CategoryForm } from "@/components/admin/category-form";
import { requireAdminUser } from "@/server/auth/session";
import { saveCategoryAction } from "../actions";

export const metadata: Metadata = { title: "Add a category" };

export default async function NewCategoryPage() {
  await requireAdminUser();
  return (
    <AdminPage title="Add a category" back={{ label: "categories", href: "/admin/categories" }}>
      <CategoryForm action={saveCategoryAction} />
    </AdminPage>
  );
}
