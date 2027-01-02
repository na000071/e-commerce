import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { AdminPage, Section } from "@/components/admin/admin-page";
import { CouponForm } from "@/components/admin/coupon-form";
import { requireAdminUser } from "@/server/auth/session";
import { getCoupon } from "@/server/cart/manage-coupons";
import { deleteCouponAction, saveCouponAction } from "../actions";

export const metadata: Metadata = { title: "Edit a discount code" };

export default async function EditDiscountPage({ params }: PageProps<"/admin/discounts/[id]">) {
  const coupon = await getCoupon(await requireAdminUser(), (await params).id);
  if (!coupon) notFound();
  return (
    <AdminPage title={coupon.code} back={{ label: "discounts", href: "/admin/discounts" }}>
      <CouponForm coupon={coupon} action={saveCouponAction} />
      <Section title="Delete this code" className="mt-12">
        {coupon.redemptionCount > 0 ? (
          <p>It has been used, so it is kept for the records. Switch it off to stop it.</p>
        ) : (
          <ActionForm
            action={deleteCouponAction}
            submitLabel="Delete for good"
            variant="secondary"
            confirm={`Delete ${coupon.code}? This cannot be undone.`}
          >
            <input type="hidden" name="id" value={coupon.id} />
          </ActionForm>
        )}
      </Section>
    </AdminPage>
  );
}
