import type { Metadata } from "next";
import { readNotice } from "@/app/admin/notices";
import { AdminLink, AdminPage, Cell, DataTable, Row, Tag } from "@/components/admin/admin-page";
import { ButtonLink } from "@/components/ui/button";
import type { Coupon } from "@/generated/prisma/client";
import { formatMoney } from "@/lib/money";
import { addDays, shopDay } from "@/lib/shop-time";
import { requireAdminUser } from "@/server/auth/session";
import { listCoupons } from "@/server/cart/manage-coupons";

export const metadata: Metadata = { title: "Discounts" };

function couponState({ isActive, startsAt, endsAt, maxRedemptions, redemptionCount }: Coupon, now: Date): string {
  if (!isActive) return "Switched off";
  if (endsAt && endsAt <= now) return "Ended";
  if (maxRedemptions !== null && redemptionCount >= maxRedemptions) return "Used up";
  if (startsAt && startsAt > now) return "Not started";
  return "On";
}

export default async function DiscountsPage({ searchParams }: PageProps<"/admin/discounts">) {
  const coupons = await listCoupons(await requireAdminUser());
  const now = new Date();
  return (
    <AdminPage
      title="Discounts"
      notice={readNotice(await searchParams)}
      actions={
        <ButtonLink href="/admin/discounts/new" prefetch={false}>
          Add a code
        </ButtonLink>
      }
    >
      {coupons.length === 0 ? (
        <p>There are no discount codes yet.</p>
      ) : (
        <DataTable caption="Discount codes" head={["Code", "Discount", "Status", "Last day", ">Used"]}>
          {coupons.map((coupon) => (
            <Row key={coupon.id}>
              <Cell>
                <AdminLink href={`/admin/discounts/${coupon.id}`} className="font-medium">
                  {coupon.code}
                </AdminLink>
              </Cell>
              <Cell>
                {coupon.type === "PERCENT" ? `${coupon.percentOff}% off` : `${formatMoney(coupon.amountOffCents ?? 0)} off`}
                {coupon.minSubtotalCents > 0 && `, from ${formatMoney(coupon.minSubtotalCents)}`}
              </Cell>
              <Cell>
                <Tag>{couponState(coupon, now)}</Tag>
              </Cell>
              <Cell>{coupon.endsAt ? addDays(shopDay(coupon.endsAt), -1) : "None"}</Cell>
              <Cell right>
                {coupon.redemptionCount}
                {coupon.maxRedemptions !== null && ` of ${coupon.maxRedemptions}`}
              </Cell>
            </Row>
          ))}
        </DataTable>
      )}
    </AdminPage>
  );
}
