import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AccountPage } from "@/components/account/account-page";
import { formatOrderDate, OrderDetails, orderStatus } from "@/components/order/order-details";
import { requireUser } from "@/server/auth/session";
import { getOrder } from "@/server/orders/orders";

export const metadata: Metadata = { title: "Your order" };

export default async function OrderPage({ params }: PageProps<"/account/orders/[number]">) {
  const { number } = await params;
  const isNumber = /^\d{1,9}$/.test(number);
  const user = await requireUser(isNumber ? `/account/orders/${number}` : "/account/orders");
  const order = isNumber ? await getOrder(user.id, Number(number)) : null;
  if (!order) notFound();
  return (
    <AccountPage title={`Order ${order.number}`}>
      <p className="mb-10 text-lg">
        {orderStatus(order.status)}, {formatOrderDate(order.createdAt)}
      </p>
      <OrderDetails order={order} />
    </AccountPage>
  );
}
