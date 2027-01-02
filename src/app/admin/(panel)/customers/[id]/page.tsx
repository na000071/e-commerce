import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminLink, AdminPage, Cell, DataTable, Row, Section, Tag } from "@/components/admin/admin-page";
import { orderStatuses } from "@/components/admin/labels";
import { PostalAddress } from "@/components/order/order-details";
import { SummaryRow } from "@/components/ui/summary-row";
import { formatMoney } from "@/lib/money";
import { formatMoment } from "@/lib/shop-time";
import { requireAdminUser } from "@/server/auth/session";
import { getCustomer } from "@/server/customers/customers";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerPage({ params }: PageProps<"/admin/customers/[id]">) {
  const customer = await getCustomer(await requireAdminUser(), (await params).id);
  if (!customer) notFound();
  return (
    <AdminPage title={customer.name} back={{ label: "customers", href: "/admin/customers" }}>
      <div className="grid grid-cols-1 gap-12">
        <dl className="grid max-w-xl gap-3 bg-sand p-6">
          <SummaryRow label="Email" value={`${customer.email}${customer.emailVerified ? "" : " (not confirmed)"}`} />
          <SummaryRow label="Joined" value={formatMoment(customer.createdAt)} />
          <SummaryRow label="Orders" value={String(customer.orderCount)} />
          <SummaryRow label="Paid in total, before refunds" value={formatMoney(customer.paidCents)} />
        </dl>
        <Section title="Orders">
          {customer.orders.length === 0 ? (
            <p>No orders yet.</p>
          ) : (
            <DataTable caption="Orders" head={["Order", "When", "Status", ">Total"]}>
              {customer.orders.map(({ number, createdAt, status, totalCents }) => (
                <Row key={number}>
                  <Cell>
                    <AdminLink href={`/admin/orders/${number}`}>{number}</AdminLink>
                  </Cell>
                  <Cell>{formatMoment(createdAt)}</Cell>
                  <Cell>
                    <Tag>{orderStatuses[status]}</Tag>
                  </Cell>
                  <Cell right>{formatMoney(totalCents)}</Cell>
                </Row>
              ))}
            </DataTable>
          )}
        </Section>
        <Section title="Saved addresses">
          {customer.addresses.length === 0 ? (
            <p>None saved.</p>
          ) : (
            <ul className="grid gap-8 sm:grid-cols-2">
              {customer.addresses.map((address) => (
                <li key={address.id}>
                  <PostalAddress
                    order={{
                      shipFullName: address.fullName,
                      shipLine1: address.line1,
                      shipLine2: address.line2,
                      shipCity: address.city,
                      shipRegion: address.region,
                      shipPostalCode: address.postalCode,
                      shipPhone: address.phone,
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </AdminPage>
  );
}
