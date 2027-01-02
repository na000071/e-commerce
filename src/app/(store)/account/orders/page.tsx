import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { Pagination } from "@/components/catalog/pagination";
import { formatOrderDate, orderStatus } from "@/components/order/order-details";
import { ButtonLink } from "@/components/ui/button";
import { Link } from "@/components/ui/link";
import { formatMoney } from "@/lib/money";
import { requireUser } from "@/server/auth/session";
import { listOrders } from "@/server/orders/orders";

export const metadata: Metadata = { title: "Your orders" };

export default async function OrdersPage({ searchParams }: PageProps<"/account/orders">) {
  const user = await requireUser("/account/orders");
  const asked = Number((await searchParams).page);
  const page = Number.isInteger(asked) && asked >= 1 && asked <= 10_000 ? asked : 1;
  const { orders, pageCount } = await listOrders(user.id, page);

  return (
    <AccountPage title="Your orders">
      {orders.length === 0 ? (
        <>
          <p className="text-lg">{page > 1 ? "There are no orders on this page." : "You haven’t ordered anything yet."}</p>
          <ButtonLink href={page > 1 ? "/account/orders" : "/shop"} className="mt-8">
            {page > 1 ? "See your latest orders" : "Shop the collection"}
          </ButtonLink>
        </>
      ) : (
        <ul className="border-t border-line">
          {orders.map((order) => (
            <li key={order.number} className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-line py-5">
              <div>
                <Link href={`/account/orders/${order.number}`} className="text-lg font-medium underline underline-offset-4">
                  Order {order.number}
                </Link>
                <p className="text-brown-soft">{formatOrderDate(order.createdAt)}</p>
              </div>
              <div className="text-right">
                <p className="font-medium">{formatMoney(order.totalCents)}</p>
                <p className="text-brown-soft">{orderStatus(order.status)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} pageCount={pageCount} hrefFor={(number) => `/account/orders?page=${number}`} />
    </AccountPage>
  );
}
