import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminLink, AdminPage, Cell, DataTable, Row, Section, Tabs } from "@/components/admin/admin-page";
import { SalesChart } from "@/components/admin/sales-chart";
import { formatMoney } from "@/lib/money";
import { requireAdminUser } from "@/server/auth/session";
import { getSalesReport, getToDo, salesPeriods } from "@/server/reports/sales";

export const metadata: Metadata = { title: "Overview" };

function Figure({ label, value, note }: { label: string; value: string; note?: ReactNode }) {
  return (
    <div className="border-t border-brown pt-3">
      <dt>{label}</dt>
      <dd>
        <span className="block text-3xl font-medium">{value}</span>
        {note && <span className="text-sm text-brown-soft">{note}</span>}
      </dd>
    </div>
  );
}

function compare(now: number, before: number, days: number): string {
  if (!before) return `Nothing to compare in the ${days} days before`;
  const change = Math.round(((now - before) / before) * 100);
  return `${change > 0 ? "+" : ""}${change}% on the ${days} days before`;
}

export default async function OverviewPage({ searchParams }: PageProps<"/admin">) {
  const user = await requireAdminUser();
  const asked = Number((await searchParams).days);
  const days = salesPeriods.find((period) => period === asked) ?? 30;
  const [report, toDo] = await Promise.all([getSalesReport(user, days), getToDo(user)]);
  const tasks = [
    { count: toDo.received, label: "to prepare", one: "order", many: "orders", href: "/admin/orders?status=PAID" },
    { count: toDo.preparing, label: "to send", one: "order", many: "orders", href: "/admin/orders?status=PROCESSING" },
    { count: toDo.lowStock, label: "low or sold out", one: "size", many: "sizes", href: "/admin/stock?show=low" },
    { count: toDo.pendingReviews, label: "to read", one: "review", many: "reviews", href: "/admin/reviews" },
  ].filter(({ count }) => count > 0);

  return (
    <AdminPage title="Overview">
      <div className="grid grid-cols-1 gap-12">
        <section>
          <h2 className="mb-4 text-heading">To do</h2>
          {tasks.length === 0 ? (
            <p>Nothing is waiting for you.</p>
          ) : (
            <ul className="flex flex-wrap gap-x-10 gap-y-2">
              {tasks.map(({ count, label, one, many, href }) => (
                <li key={href}>
                  <AdminLink href={href} className="inline-block py-1.5 text-lg">
                    {count} {count === 1 ? one : many} {label}
                  </AdminLink>
                </li>
              ))}
            </ul>
          )}
        </section>

        <Section title="Sales">
          <Tabs
            label="Period"
            tabs={salesPeriods.map((period) => ({
              label: `Last ${period} days`,
              href: `/admin?days=${period}`,
              isCurrent: period === days,
            }))}
          />
          <dl className="mb-12 grid gap-8 sm:grid-cols-2 xl:grid-cols-4">
            <Figure
              label="Sales"
              value={formatMoney(report.salesCents)}
              note={compare(report.salesCents, report.previousSalesCents, days)}
            />
            <Figure label="Orders" value={String(report.orders)} note={`${report.itemsSold} items sold`} />
            <Figure
              label="Average order"
              value={report.orders ? formatMoney(Math.round(report.salesCents / report.orders)) : "None yet"}
            />
            <Figure label="Refunds" value={formatMoney(report.refundedCents)} note="Not taken off the sales shown here" />
          </dl>
          <SalesChart key={days} bars={report.bars} title={days === 90 ? "Sales by week" : "Sales by day"} />
          <p className="mt-6 max-w-prose text-sm text-brown-soft">
            Sales are what customers paid for items, after discounts and before delivery and tax. Cancelled orders are
            included, and their refunds are counted in Refunds.
          </p>
        </Section>

        <Section title="Best sellers">
          {report.best.length === 0 ? (
            <p>Nothing was sold in this period.</p>
          ) : (
            <DataTable caption="Best sellers" head={["Product", ">Units", ">Before discounts"]}>
              {report.best.map(({ id, name, units, cents }) => (
                <Row key={id}>
                  <Cell>
                    <AdminLink href={`/admin/products/${id}`}>{name}</AdminLink>
                  </Cell>
                  <Cell right>{units}</Cell>
                  <Cell right>{formatMoney(cents)}</Cell>
                </Row>
              ))}
            </DataTable>
          )}
        </Section>
      </div>
    </AdminPage>
  );
}
