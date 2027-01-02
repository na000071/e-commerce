import type { Metadata } from "next";
import { readListQuery } from "@/app/admin/list-query";
import { AdminLink, AdminPage, Cell, DataTable, Row, Tag } from "@/components/admin/admin-page";
import { ListFilter } from "@/components/admin/list-filter";
import { Pagination } from "@/components/catalog/pagination";
import { formatMoment } from "@/lib/shop-time";
import { requireAdminUser } from "@/server/auth/session";
import { listCustomers } from "@/server/customers/customers";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  const user = await requireAdminUser();
  const query = readListQuery(await searchParams);
  const { customers, pageCount } = await listCustomers(user, query);
  return (
    <AdminPage title="Customers">
      <p className="mb-6 max-w-prose">
        People with an account. Guests have none, so find them by email on the{" "}
        <AdminLink href="/admin/orders">Orders page</AdminLink>.
      </p>
      <ListFilter path="/admin/customers" search={query.search} searchLabel="Name or email" />
      {customers.length === 0 ? (
        <p>No customers match.</p>
      ) : (
        <DataTable caption="Customers" head={["Name", "Email", "Joined", ">Orders"]}>
          {customers.map(({ id, name, email, role, createdAt, _count }) => (
            <Row key={id}>
              <Cell>
                <AdminLink href={`/admin/customers/${id}`} className="font-medium">
                  {name}
                </AdminLink>{" "}
                {role === "ADMIN" && <Tag>Administrator</Tag>}
              </Cell>
              <Cell>{email}</Cell>
              <Cell>{formatMoment(createdAt)}</Cell>
              <Cell right>{_count.orders}</Cell>
            </Row>
          ))}
        </DataTable>
      )}
      <Pagination page={query.page} pageCount={pageCount} hrefFor={query.hrefFor("/admin/customers")} />
    </AdminPage>
  );
}
