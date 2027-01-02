import type { Metadata } from "next";
import { AdminLink, AdminPage, Cell, DataTable, Row, Tag } from "@/components/admin/admin-page";
import { requireAdminUser } from "@/server/auth/session";
import { listStock } from "@/server/catalog/browse-catalog";

export const metadata: Metadata = { title: "Stock" };

export default async function StockPage({ searchParams }: PageProps<"/admin/stock">) {
  const user = await requireAdminUser();
  const onlyLow = (await searchParams).show === "low";
  const rows = await listStock(user, onlyLow);
  return (
    <AdminPage title="Stock">
      <p className="mb-6">
        {onlyLow ? "Showing sizes that are low or sold out. " : "Lowest stock first. "}
        <AdminLink href={onlyLow ? "/admin/stock" : "/admin/stock?show=low"}>
          {onlyLow ? "Show everything" : "Show only low stock"}
        </AdminLink>
      </p>
      {rows.length === 0 ? (
        <p>Nothing is low.</p>
      ) : (
        <DataTable caption="Stock" head={["Product", ">On hand", ">Being paid for", ">For sale", "Level"]}>
          {rows.map(({ id, name, sku, product, onHand, reserved, forSale, isLow }) => (
            <Row key={id}>
              <Cell>
                <AdminLink href={`/admin/stock/${id}`} className="font-medium">
                  {product.name}, {name}
                </AdminLink>
                <span className="block text-sm text-brown-soft">
                  {sku}
                  {product.status === "DRAFT" && ", draft"}
                </span>
              </Cell>
              <Cell right>{onHand}</Cell>
              <Cell right>{reserved}</Cell>
              <Cell right>{forSale}</Cell>
              <Cell>{forSale <= 0 ? <Tag tone="alert">Sold out</Tag> : isLow ? <Tag tone="alert">Low</Tag> : "Good"}</Cell>
            </Row>
          ))}
        </DataTable>
      )}
    </AdminPage>
  );
}
