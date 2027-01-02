import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { AdminPage, Section } from "@/components/admin/admin-page";
import { ZoneForm } from "@/components/admin/zone-form";
import { toPriceField } from "@/lib/form-values";
import { requireAdminUser } from "@/server/auth/session";
import { getZone } from "@/server/shipping/manage-shipping";
import { deleteZoneAction, saveZoneAction } from "../actions";

export const metadata: Metadata = { title: "Edit a delivery area" };

export default async function EditDeliveryPage({ params }: PageProps<"/admin/delivery/[id]">) {
  const zone = await getZone(await requireAdminUser(), (await params).id);
  if (!zone) notFound();
  return (
    <AdminPage title={zone.name} back={{ label: "delivery", href: "/admin/delivery" }}>
      <ZoneForm
        action={saveZoneAction}
        zone={{
          id: zone.id,
          name: zone.name,
          regions: zone.regions,
          rates: zone.rates.map((rate) => ({
            id: rate.id,
            name: rate.name,
            price: toPriceField(rate.priceCents),
            freeOver: toPriceField(rate.freeOverCents),
            minDays: String(rate.minDays ?? ""),
            maxDays: String(rate.maxDays ?? ""),
            isActive: rate.isActive,
          })),
        }}
      />
      <Section title="Delete this area" className="mt-12">
        <ActionForm
          action={deleteZoneAction}
          submitLabel="Delete for good"
          variant="secondary"
          confirm={`Delete ${zone.name}? Its provinces may no longer be able to order.`}
        >
          <input type="hidden" name="id" value={zone.id} />
          <p>Orders already placed keep their delivery details.</p>
        </ActionForm>
      </Section>
    </AdminPage>
  );
}
