import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { AdminPage, Section } from "@/components/admin/admin-page";
import { CategoryForm } from "@/components/admin/category-form";
import { requireAdminUser } from "@/server/auth/session";
import { getCategoryForEditing } from "@/server/catalog/browse-catalog";
import { deleteCategoryAction, saveCategoryAction } from "../actions";

export const metadata: Metadata = { title: "Edit a category" };

export default async function EditCategoryPage({ params }: PageProps<"/admin/categories/[id]">) {
  const category = await getCategoryForEditing(await requireAdminUser(), (await params).id);
  if (!category) notFound();
  return (
    <AdminPage title={category.name} back={{ label: "categories", href: "/admin/categories" }}>
      <CategoryForm category={category} action={saveCategoryAction} />
      <Section title="Delete this category" className="mt-12">
        {category._count.products ? (
          <p>Move its products to another category first.</p>
        ) : (
          <ActionForm
            action={deleteCategoryAction}
            submitLabel="Delete for good"
            variant="secondary"
            confirm={`Delete ${category.name}? This cannot be undone.`}
          >
            <input type="hidden" name="id" value={category.id} />
          </ActionForm>
        )}
      </Section>
    </AdminPage>
  );
}
