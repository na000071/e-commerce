import type { Metadata } from "next";
import { readListQuery } from "@/app/admin/list-query";
import { AdminPage, Cell, DataTable, Row } from "@/components/admin/admin-page";
import { describeChange } from "@/components/admin/describe-change";
import { Pagination } from "@/components/catalog/pagination";
import { formatMoment } from "@/lib/shop-time";
import { requireAdminUser } from "@/server/auth/session";
import { listActivity } from "@/server/change";

export const metadata: Metadata = { title: "Activity" };

/** "coupon.update" becomes "Coupon update". */
const readable = (action: string) => (action.charAt(0).toUpperCase() + action.slice(1)).replaceAll(".", " ");

export default async function ActivityPage({ searchParams }: PageProps<"/admin/activity">) {
  const user = await requireAdminUser();
  const query = readListQuery(await searchParams);
  const { entries, pageCount } = await listActivity(user, query.page);
  return (
    <AdminPage title="Activity">
      <p className="mb-6">Every change administrators make, newest first. Nobody can edit this list here.</p>
      {entries.length === 0 ? (
        <p>Nothing yet.</p>
      ) : (
        <DataTable caption="Activity" head={["When", "Who", "What", "Details"]}>
          {entries.map(({ id, createdAt, actor, action, details }) => (
            <Row key={id}>
              <Cell>{formatMoment(createdAt)}</Cell>
              <Cell>{actor?.name ?? "Outside the website"}</Cell>
              <Cell>{readable(action)}</Cell>
              <Cell className="text-sm text-brown-soft">{details && describeChange(details)}</Cell>
            </Row>
          ))}
        </DataTable>
      )}
      <Pagination page={query.page} pageCount={pageCount} hrefFor={query.hrefFor("/admin/activity")} />
    </AdminPage>
  );
}
