import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/admin-page";
import { ZoneForm } from "@/components/admin/zone-form";
import { requireAdminUser } from "@/server/auth/session";
import { saveZoneAction } from "../actions";

export const metadata: Metadata = { title: "Add a delivery area" };

export default async function NewDeliveryPage() {
  await requireAdminUser();
  return (
    <AdminPage title="Add a delivery area" back={{ label: "delivery", href: "/admin/delivery" }}>
      <ZoneForm action={saveZoneAction} />
    </AdminPage>
  );
}
