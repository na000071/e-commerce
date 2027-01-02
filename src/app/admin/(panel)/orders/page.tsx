import type { Metadata } from "next";
import { readListQuery } from "@/app/admin/list-query";
import { AdminLink, AdminPage, Cell, DataTable, Row, Tag } from "@/components/admin/admin-page";
import { keysOf, orderStatuses } from "@/components/admin/labels";
import { ListFilter } from "@/components/admin/list-filter";
import { Pagination } from "@/components/catalog/pagination";
import { formatMoney } from "@/lib/money";
import { formatMoment } from "@/lib/shop-time";
import { requireAdminUser } from "@/server/auth/session";
import { listAllOrders } from "@/server/orders/manage-orders";

export const metadata: Metadata = { title: "Orders" };

export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const user = await requireAdminUser();
  const query = readListQuery(await searchParams, keysOf(orderStatuses));
  const { orders, pageCount } = await listAllOrders(user, query);
  return (
    <AdminPage title="Orders">
      <ListFilter
        path="/admin/orders"
        search={query.search}
        searchLabel="Order number, name or email"
        status={query.status}
        statuses={orderStatuses}
      />
      {orders.length === 0 ? (
        <p>{query.search || query.status ? "No orders match." : "There are no orders yet."}</p>
      ) : (
        <DataTable caption="Orders" head={["Order", "When", "Customer", "Status", ">Total"]}>
          {orders.map((order) => (
            <Row key={order.id}>
              <Cell>
                <AdminLink href={`/admin/orders/${order.number}`} className="font-medium">
                  {order.number}
                </AdminLink>
              </Cell>
              <Cell>{formatMoment(order.createdAt)}</Cell>
              <Cell>
                {order.shipFullName}
                <span className="block text-sm text-brown-soft">{order.email}</span>
              </Cell>
              <Cell>
                <Tag>{orderStatuses[order.status]}</Tag>
                {order.payments.some(({ status }) => status !== "SUCCEEDED") && (
                  <span className="block text-sm text-brown-soft">Refunded</span>
                )}
              </Cell>
              <Cell right>{formatMoney(order.totalCents)}</Cell>
            </Row>
          ))}
        </DataTable>
      )}
      <Pagination page={query.page} pageCount={pageCount} hrefFor={query.hrefFor("/admin/orders")} />
    </AdminPage>
  );
}
