import type { Metadata } from "next";
import { readNotice } from "@/app/admin/notices";
import { AdminLink, AdminPage, Cell, DataTable, Row } from "@/components/admin/admin-page";
import { ButtonLink } from "@/components/ui/button";
import { provinces } from "@/lib/canada";
import { formatMoney } from "@/lib/money";
import { requireAdminUser } from "@/server/auth/session";
import { listZones } from "@/server/shipping/manage-shipping";

export const metadata: Metadata = { title: "Delivery" };

const nameOf = (region: string) => provinces.find(({ code }) => code === region)?.name ?? region;

export default async function DeliveryPage({ searchParams }: PageProps<"/admin/delivery">) {
  const { zones, withoutDelivery } = await listZones(await requireAdminUser());
  return (
    <AdminPage
      title="Delivery"
      notice={readNotice(await searchParams)}
      actions={
        <ButtonLink href="/admin/delivery/new" prefetch={false}>
          Add an area
        </ButtonLink>
      }
    >
      {withoutDelivery.length > 0 && (
        <p className="mb-8 max-w-prose border-l-2 border-error pl-4">
          <strong className="font-medium">No delivery yet:</strong> {withoutDelivery.map(({ name }) => name).join(", ")}.
          Customers there cannot order.
        </p>
      )}
      {zones.length > 0 && (
        <DataTable caption="Delivery areas" head={["Area", "Covers", "Methods"]}>
          {zones.map(({ id, name, regions, rates }) => (
            <Row key={id}>
              <Cell>
                <AdminLink href={`/admin/delivery/${id}`} className="font-medium">
                  {name}
                </AdminLink>
              </Cell>
              <Cell>{regions.length ? regions.map(nameOf).join(", ") : "Everywhere else in Canada"}</Cell>
              <Cell>
                {rates.length === 0
                  ? "None"
                  : rates.map((rate) => (
                      <span key={rate.id} className="block">
                        {rate.name}: {formatMoney(rate.priceCents)}
                        {rate.freeOverCents !== null && `, free from ${formatMoney(rate.freeOverCents)}`}
                        {!rate.isActive && " (switched off)"}
                      </span>
                    ))}
              </Cell>
            </Row>
          ))}
        </DataTable>
      )}
    </AdminPage>
  );
}
