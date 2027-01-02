import type { Metadata } from "next";
import { readListQuery } from "@/app/admin/list-query";
import { readNotice } from "@/app/admin/notices";
import { AdminLink, AdminPage, Cell, DataTable, Row, Tag } from "@/components/admin/admin-page";
import { keysOf, productStatuses } from "@/components/admin/labels";
import { ListFilter } from "@/components/admin/list-filter";
import { Pagination } from "@/components/catalog/pagination";
import { ButtonLink } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import { requireAdminUser } from "@/server/auth/session";
import { listAllProducts } from "@/server/catalog/browse-catalog";

export const metadata: Metadata = { title: "Products" };

export default async function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  const user = await requireAdminUser();
  const params = await searchParams;
  const query = readListQuery(params, keysOf(productStatuses));
  const { products, pageCount } = await listAllProducts(user, query);
  return (
    <AdminPage
      title="Products"
      notice={readNotice(params)}
      actions={
        <ButtonLink href="/admin/products/new" prefetch={false}>
          Add a product
        </ButtonLink>
      }
    >
      <ListFilter
        path="/admin/products"
        search={query.search}
        searchLabel="Name or SKU"
        status={query.status}
        statuses={productStatuses}
      />
      {products.length === 0 ? (
        <p>No products match.</p>
      ) : (
        <DataTable caption="Products" head={["Product", "Category", "Status", ">Price", ">In stock", "Pictures"]}>
          {products.map(({ id, name, category, status, isFeatured, variants, images }) => {
            const prices = variants.map(({ priceCents }) => priceCents);
            const units = variants.reduce((sum, { inventory }) => sum + (inventory?.onHand ?? 0), 0);
            return (
              <Row key={id}>
                <Cell>
                  <AdminLink href={`/admin/products/${id}`} className="font-medium">
                    {name}
                  </AdminLink>
                  {isFeatured && <span className="block text-sm text-brown-soft">Featured</span>}
                </Cell>
                <Cell>{category.name}</Cell>
                <Cell>
                  <Tag>{productStatuses[status]}</Tag>
                </Cell>
                <Cell right>
                  {prices.length === 0
                    ? "None"
                    : `${new Set(prices).size > 1 ? "From " : ""}${formatMoney(Math.min(...prices))}`}
                </Cell>
                <Cell right>{units}</Cell>
                <Cell>{images.length ? "Yes" : "None yet"}</Cell>
              </Row>
            );
          })}
        </DataTable>
      )}
      <Pagination page={query.page} pageCount={pageCount} hrefFor={query.hrefFor("/admin/products")} />
    </AdminPage>
  );
}
