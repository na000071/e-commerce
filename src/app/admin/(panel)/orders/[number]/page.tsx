import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { readNotice } from "@/app/admin/notices";
import { ActionForm, FormText } from "@/components/admin/action-form";
import { AdminLink, AdminPage, Cell, DataTable, Row, Section } from "@/components/admin/admin-page";
import { orderStatuses } from "@/components/admin/labels";
import { PostalAddress } from "@/components/order/order-details";
import { CheckboxField } from "@/components/ui/field";
import { SummaryRow } from "@/components/ui/summary-row";
import { toPriceField } from "@/lib/form-values";
import { formatMoney } from "@/lib/money";
import { formatMoment } from "@/lib/shop-time";
import { requireAdminUser } from "@/server/auth/session";
import { isTestMode } from "@/server/checkout/stripe";
import { getOrderForStaff } from "@/server/orders/manage-orders";
import {
  cancelOrderAction,
  correctShipmentAction,
  markDeliveredAction,
  refundOrderAction,
  shipOrderAction,
  startPreparingAction,
} from "../actions";

export const metadata: Metadata = { title: "Order" };

const refundStatuses = { PENDING: "On its way", SUCCEEDED: "Done", FAILED: "Failed", CANCELLED: "Cancelled" };

function ShipmentFields({ carrier, trackingNumber }: { carrier?: string; trackingNumber?: string | null }) {
  return (
    <>
      <FormText label="Delivered by" name="carrier" required maxLength={60} defaultValue={carrier} hint="The company carrying it." />
      <FormText label="Tracking number (optional)" name="trackingNumber" maxLength={60} defaultValue={trackingNumber ?? ""} />
    </>
  );
}

export default async function OrderPage({ params, searchParams }: PageProps<"/admin/orders/[number]">) {
  const user = await requireAdminUser();
  const { number } = await params;
  const order = /^\d{1,9}$/.test(number) ? await getOrderForStaff(user, Number(number)) : null;
  if (!order) notFound();
  const payment = order.payments[0];
  const shipment = order.shipments[0];
  const canCancel = order.status === "PAID" || order.status === "PROCESSING";
  const canShip = canCancel && payment?.status !== "REFUNDED";
  const ids: ReactNode = (
    <>
      <input type="hidden" name="id" value={order.id} />
      <input type="hidden" name="number" value={order.number} />
    </>
  );

  return (
    <AdminPage
      title={`Order ${order.number}`}
      back={{ label: "orders", href: "/admin/orders" }}
      notice={readNotice(await searchParams)}
    >
      <p className="mb-8 text-lg">
        <strong className="font-medium">{orderStatuses[order.status]}</strong>, ordered {formatMoment(order.createdAt)}
      </p>

      <div className="grid grid-cols-1 gap-12">
        <DataTable caption="Items" head={["Item", "SKU", ">Price", ">Quantity", ">Total"]}>
          {order.items.map((item) => (
            <Row key={item.id}>
              <Cell>
                {item.productName}
                {item.variantName && `, ${item.variantName}`}
              </Cell>
              <Cell>{item.sku}</Cell>
              <Cell right>{formatMoney(item.unitPriceCents)}</Cell>
              <Cell right>{item.quantity}</Cell>
              <Cell right>{formatMoney(item.totalCents)}</Cell>
            </Row>
          ))}
        </DataTable>

        <div className="grid items-start gap-12 md:grid-cols-2">
          <div>
            <h2 className="mb-5 text-heading">Deliver to</h2>
            <PostalAddress order={order} />
            <p className="mt-4">{order.shippingMethod}</p>
            <p className="mt-4 break-words">
              {order.email}
              <span className="block">
                {order.userId ? <AdminLink href={`/admin/customers/${order.userId}`}>See customer</AdminLink> : "Bought as a guest"}
              </span>
            </p>
          </div>
          <dl className="grid gap-3 bg-sand p-6">
            <SummaryRow label="Subtotal" value={formatMoney(order.subtotalCents)} />
            {order.discountCents > 0 && (
              <SummaryRow label={`Discount (${order.couponCode})`} value={formatMoney(-order.discountCents)} />
            )}
            <SummaryRow label="Delivery" value={formatMoney(order.shippingCents)} />
            <SummaryRow label="Tax" value={formatMoney(order.taxCents)} />
            <SummaryRow strong label="Paid" value={formatMoney(order.totalCents)} />
            {order.refundedCents > 0 && <SummaryRow label="Refunded" value={formatMoney(-order.refundedCents)} />}
          </dl>
        </div>

        {(canShip || order.status === "SHIPPED" || shipment) && (
          <Section title="Delivery">
            <div className="grid items-start gap-10 md:grid-cols-2">
              {order.status === "PAID" && canShip && (
                <ActionForm action={startPreparingAction} submitLabel="Start preparing">
                  {ids}
                  <p>Lets the customer see that you are working on it. You can also skip this step.</p>
                </ActionForm>
              )}
              {canShip && (
                <ActionForm action={shipOrderAction} submitLabel="Mark as sent" variant={order.status === "PAID" ? "secondary" : "primary"}>
                  {ids}
                  <ShipmentFields />
                </ActionForm>
              )}
              {order.status === "SHIPPED" && (
                <>
                  <ActionForm action={markDeliveredAction} submitLabel="Mark as delivered">
                    {ids}
                    <p>Use this once the parcel has arrived.</p>
                  </ActionForm>
                  <ActionForm action={correctShipmentAction} submitLabel="Save and email the customer" variant="secondary">
                    {ids}
                    <ShipmentFields {...shipment} />
                  </ActionForm>
                </>
              )}
              {order.status === "DELIVERED" && shipment && (
                <p>
                  {shipment.carrier}
                  {shipment.trackingNumber && `, tracking number ${shipment.trackingNumber}`}. Sent{" "}
                  {formatMoment(shipment.shippedAt)}
                  {shipment.deliveredAt && `, delivered ${formatMoment(shipment.deliveredAt)}`}.
                </p>
              )}
            </div>
          </Section>
        )}

        <Section title="Payment">
          {payment ? (
            <>
              <p className="mb-6">
                <a
                  href={`https://dashboard.stripe.com/${isTestMode ? "test/" : ""}payments/${payment.stripePaymentIntentId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-4"
                >
                  Open the payment in Stripe (new tab)
                </a>
              </p>
              {payment.refunds.length > 0 && (
                <div className="mb-8">
                  <DataTable caption="Refunds" head={["When", ">Amount", "Status", "Reason"]}>
                    {payment.refunds.map((refund) => (
                      <Row key={refund.id}>
                        <Cell>{formatMoment(refund.createdAt)}</Cell>
                        <Cell right>{formatMoney(refund.amountCents)}</Cell>
                        <Cell>{refundStatuses[refund.status]}</Cell>
                        <Cell>{refund.reason}</Cell>
                      </Row>
                    ))}
                  </DataTable>
                </div>
              )}
              {order.refundableCents > 0 ? (
                <ActionForm
                  // A new form once the amount changes, so it never offers more than is left.
                  key={order.refundedCents}
                  action={refundOrderAction}
                  submitLabel="Refund"
                  variant="secondary"
                  confirm="Send this refund to the customer? This cannot be undone."
                >
                  {ids}
                  <input type="hidden" name="seenRefundedCents" value={order.refundedCents} />
                  <input type="hidden" name="requestId" value={randomUUID()} />
                  <FormText
                    label="Amount to refund"
                    name="amount"
                    errorName="amountCents"
                    inputMode="decimal"
                    required
                    hint={`Up to ${formatMoney(order.refundableCents)}. Returned items go back into stock on the Stock page.`}
                    defaultValue={toPriceField(order.refundableCents)}
                  />
                  <FormText label="Reason (optional, for the shop only)" name="reason" maxLength={200} />
                </ActionForm>
              ) : (
                <p>Everything has been refunded.</p>
              )}
            </>
          ) : (
            <p>This order cost nothing, so there is no payment.</p>
          )}
        </Section>

        {canCancel && (
          <Section title="Cancel this order">
            <ActionForm
              action={cancelOrderAction}
              submitLabel="Cancel order"
              variant="secondary"
              confirm={`Cancel order ${order.number}${order.refundableCents > 0 ? ` and refund ${formatMoney(order.refundableCents)}` : ""}? This cannot be undone.`}
            >
              {ids}
              <p>
                {order.refundableCents > 0
                  ? `Refunds the remaining ${formatMoney(order.refundableCents)} and emails the customer.`
                  : "Emails the customer. There is nothing left to refund."}
              </p>
              <CheckboxField label="Put the items back in stock" name="returnToStock" defaultChecked />
            </ActionForm>
          </Section>
        )}
      </div>
    </AdminPage>
  );
}
