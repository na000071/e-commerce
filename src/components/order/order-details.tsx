import { SummaryRow } from "@/components/ui/summary-row";
import { provinces } from "@/lib/canada";
import { formatMoney } from "@/lib/money";
import type { OrderDetails as Order } from "@/server/orders/orders";

const statusLabels: Record<Order["status"], string> = {
  PAID: "Order received",
  PROCESSING: "Being prepared",
  SHIPPED: "On its way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const orderStatus = (status: Order["status"]) => statusLabels[status];

export function formatOrderDate(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: "America/Toronto" }).format(date);
}

type ShipTo = Pick<
  Order,
  "shipFullName" | "shipLine1" | "shipLine2" | "shipCity" | "shipRegion" | "shipPostalCode" | "shipPhone"
>;

export function PostalAddress({ order }: { order: ShipTo }) {
  const province = provinces.find(({ code }) => code === order.shipRegion)?.name ?? order.shipRegion;
  return (
    <address className="break-words not-italic">
      {[
        order.shipFullName,
        order.shipLine1,
        order.shipLine2,
        `${order.shipCity}, ${province}`,
        order.shipPostalCode,
        order.shipPhone,
      ]
        .filter(Boolean)
        .map((line, index) => (
          <span key={index} className="block">
            {line}
          </span>
        ))}
    </address>
  );
}

/** A paid order, for the confirmation page and the account. */
export function OrderDetails({ order }: { order: Order }) {
  const refundedCents = order.payments
    .flatMap(({ refunds }) => refunds)
    .reduce((sum, { amountCents }) => sum + amountCents, 0);
  return (
    <div className="grid items-start gap-12 lg:grid-cols-[1fr_22rem]">
      <div>
        <h2 className="text-heading">Items</h2>
        <ul className="mt-4 border-t border-line">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-6 border-b border-line py-4">
              <div>
                <p className="font-medium">{item.productName}</p>
                <p className="text-brown-soft">
                  {item.variantName && `${item.variantName}, `}
                  {item.quantity} × {formatMoney(item.unitPriceCents)}
                </p>
              </div>
              <p>{formatMoney(item.totalCents)}</p>
            </li>
          ))}
        </ul>
        <h2 className="mt-10 text-heading">Delivery</h2>
        <p className="mt-4">{order.shippingMethod}</p>
        {order.shipments.map(({ carrier, trackingNumber }) => (
          <p key={`${carrier} ${trackingNumber}`} className="mt-4 break-words">
            Sent with {carrier}
            {trackingNumber && `, tracking number ${trackingNumber}`}
          </p>
        ))}
        <div className="mt-4">
          <PostalAddress order={order} />
        </div>
      </div>
      <section aria-labelledby="totals-title" className="bg-sand p-6 md:p-8">
        <h2 id="totals-title" className="text-heading">
          Total
        </h2>
        <dl className="mt-6 space-y-3">
          <SummaryRow label="Subtotal" value={formatMoney(order.subtotalCents)} />
          {order.discountCents > 0 && (
            <SummaryRow label={`Discount (${order.couponCode})`} value={formatMoney(-order.discountCents)} />
          )}
          <SummaryRow label="Delivery" value={order.shippingCents === 0 ? "Free" : formatMoney(order.shippingCents)} />
          <SummaryRow label="Tax" value={formatMoney(order.taxCents)} />
          <SummaryRow strong label="Paid" value={`${formatMoney(order.totalCents)} CAD`} />
          {refundedCents > 0 && <SummaryRow label="Refunded" value={formatMoney(-refundedCents)} />}
        </dl>
      </section>
    </div>
  );
}
