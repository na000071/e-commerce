import type { Metadata } from "next";
import { readNotice } from "@/app/admin/notices";
import { AdminLink, AdminPage, Cell, DataTable, Row } from "@/components/admin/admin-page";
import { ButtonLink } from "@/components/ui/button";
import { requireAdminUser } from "@/server/auth/session";
import { listAllCategories } from "@/server/catalog/browse-catalog";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage({ searchParams }: PageProps<"/admin/categories">) {
  const categories = await listAllCategories(await requireAdminUser());
  return (
    <AdminPage
      title="Categories"
      notice={readNotice(await searchParams)}
      actions={
        <ButtonLink href="/admin/categories/new" prefetch={false}>
          Add a category
        </ButtonLink>
      }
    >
      <DataTable caption="Categories" head={["Category", "Web address", ">Products", ">Order in lists"]}>
        {categories.map(({ id, name, slug, position, _count }) => (
          <Row key={id}>
            <Cell>
              <AdminLink href={`/admin/categories/${id}`} className="font-medium">
                {name}
              </AdminLink>
            </Cell>
            <Cell>/categories/{slug}</Cell>
            <Cell right>{_count.products}</Cell>
            <Cell right>{position}</Cell>
          </Row>
        ))}
      </DataTable>
    </AdminPage>
  );
}
