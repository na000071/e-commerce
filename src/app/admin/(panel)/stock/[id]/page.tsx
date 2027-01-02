import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { readNotice } from "@/app/admin/notices";
import { ActionForm, FormSelect, FormText } from "@/components/admin/action-form";
import { AdminLink, AdminPage, Cell, DataTable, Row, Section } from "@/components/admin/admin-page";
import { movementReasons } from "@/components/admin/labels";
import { SummaryRow } from "@/components/ui/summary-row";
import { formatMoment } from "@/lib/shop-time";
import { requireAdminUser } from "@/server/auth/session";
import { getStockHistory } from "@/server/catalog/browse-catalog";
import { adjustStockAction, setLowStockAction } from "../actions";

export const metadata: Metadata = { title: "Change stock" };

export default async function StockItemPage({ params, searchParams }: PageProps<"/admin/stock/[id]">) {
  const variant = await getStockHistory(await requireAdminUser(), (await params).id);
  if (!variant?.inventory) notFound();
  const { onHand, reserved, lowStockThreshold } = variant.inventory;
  const notice = readNotice(await searchParams);
  return (
    <AdminPage
      title={`${variant.product.name}, ${variant.name}`}
      back={{ label: "stock", href: "/admin/stock" }}
      notice={notice}
      actions={<AdminLink href={`/admin/products/${variant.product.id}`}>Edit product</AdminLink>}
    >
      <div className="grid grid-cols-1 gap-12">
        <div className="grid items-start gap-12 md:grid-cols-2">
          <dl className="grid gap-3 bg-sand p-6">
            <SummaryRow label="On hand" value={String(onHand)} />
            <SummaryRow label="Being paid for right now" value={String(reserved)} />
            <SummaryRow strong label="For sale" value={String(onHand - reserved)} />
          </dl>
          <ActionForm key={notice?.key} action={adjustStockAction} submitLabel="Change stock">
            <input type="hidden" name="variantId" value={variant.id} />
            <FormText
              label="Units to add or remove"
              name="delta"
              required
              hint="Such as 12 to add twelve, or -2 to remove two."
            />
            <FormSelect label="Reason" name="reason" defaultValue="RESTOCK">
              {(["RESTOCK", "CORRECTION", "DAMAGE", "RETURN"] as const).map((reason) => (
                <option key={reason} value={reason}>
                  {movementReasons[reason]}
                </option>
              ))}
            </FormSelect>
            <FormText label="Note (optional)" name="note" maxLength={500} />
          </ActionForm>
        </div>

        <Section title="Low stock warning">
          <ActionForm action={setLowStockAction} submitLabel="Save" variant="secondary">
            <input type="hidden" name="variantId" value={variant.id} />
            <FormText
              label="Warn from this many units"
              name="lowStockThreshold"
              inputMode="numeric"
              required
              hint="Shoppers also see “Only a few left” from here."
              defaultValue={lowStockThreshold}
            />
          </ActionForm>
        </Section>

        <Section title="History">
          {variant.movements.length === 0 ? (
            <p>No changes yet.</p>
          ) : (
            <DataTable caption="Stock history" head={["When", ">Change", "Reason", "Who", "Note"]}>
              {variant.movements.map(({ id, createdAt, delta, reason, note, actor, order }) => (
                <Row key={id}>
                  <Cell>{formatMoment(createdAt)}</Cell>
                  <Cell right>{delta > 0 ? `+${delta}` : delta}</Cell>
                  <Cell>
                    {movementReasons[reason]}
                    {order && (
                      <>
                        , <AdminLink href={`/admin/orders/${order.number}`}>order {order.number}</AdminLink>
                      </>
                    )}
                  </Cell>
                  <Cell>{actor?.name ?? "Shop"}</Cell>
                  <Cell>{note}</Cell>
                </Row>
              ))}
            </DataTable>
          )}
        </Section>
      </div>
    </AdminPage>
  );
}
