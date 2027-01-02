import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/admin-page";
import { CouponForm } from "@/components/admin/coupon-form";
import { requireAdminUser } from "@/server/auth/session";
import { saveCouponAction } from "../actions";

export const metadata: Metadata = { title: "Add a discount code" };

export default async function NewDiscountPage() {
  await requireAdminUser();
  return (
    <AdminPage title="Add a discount code" back={{ label: "discounts", href: "/admin/discounts" }}>
      <CouponForm action={saveCouponAction} />
    </AdminPage>
  );
}
