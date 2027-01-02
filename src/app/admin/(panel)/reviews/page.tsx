import type { Metadata } from "next";
import { readListQuery } from "@/app/admin/list-query";
import { readNotice } from "@/app/admin/notices";
import { ActionForm } from "@/components/admin/action-form";
import { AdminLink, AdminPage, Tabs } from "@/components/admin/admin-page";
import { keysOf, reviewStatuses } from "@/components/admin/labels";
import { Pagination } from "@/components/catalog/pagination";
import { Stars } from "@/components/product/stars";
import { formatMoment } from "@/lib/shop-time";
import { requireAdminUser } from "@/server/auth/session";
import { listReviews } from "@/server/reviews/reviews";
import { approveReviewAction, deleteReviewAction, rejectReviewAction } from "./actions";

export const metadata: Metadata = { title: "Reviews" };

export default async function ReviewsPage({ searchParams }: PageProps<"/admin/reviews">) {
  const user = await requireAdminUser();
  const params = await searchParams;
  const query = readListQuery(params, keysOf(reviewStatuses));
  const status = query.status ?? "PENDING";
  const { reviews, pageCount } = await listReviews(user, { status, page: query.page });
  return (
    <AdminPage title="Reviews" notice={readNotice(params)}>
      <Tabs
        label="Review status"
        tabs={keysOf(reviewStatuses).map((option) => ({
          label: reviewStatuses[option],
          href: `/admin/reviews?status=${option}`,
          isCurrent: option === status,
        }))}
      />
      {reviews.length === 0 ? (
        <p>{status === "PENDING" ? "No reviews are waiting." : "There are none."}</p>
      ) : (
        <ul className="border-t border-line">
          {reviews.map((review) => (
            <li key={review.id} className="border-b border-line py-6">
              <Stars rating={review.rating} />
              {review.title && <h2 className="mt-2 text-heading break-words">{review.title}</h2>}
              <p className="mt-2 max-w-prose break-words whitespace-pre-line">{review.body}</p>
              <p className="mt-3 text-sm text-brown-soft">
                <AdminLink href={`/admin/products/${review.product.id}`}>{review.product.name}</AdminLink>, by{" "}
                <AdminLink href={`/admin/customers/${review.user.id}`}>{review.user.name}</AdminLink>,{" "}
                {formatMoment(review.createdAt)}
              </p>
              <div className="mt-5 flex flex-wrap gap-4">
                {status !== "APPROVED" && (
                  <ActionForm action={approveReviewAction} submitLabel="Approve" className="max-w-max">
                    <input type="hidden" name="id" value={review.id} />
                  </ActionForm>
                )}
                {status !== "REJECTED" && (
                  <ActionForm action={rejectReviewAction} submitLabel="Reject" variant="secondary" className="max-w-max">
                    <input type="hidden" name="id" value={review.id} />
                  </ActionForm>
                )}
                <ActionForm
                  action={deleteReviewAction}
                  submitLabel="Delete"
                  variant="secondary"
                  className="max-w-max"
                  confirm="Delete this review? The customer could then write a new one. This cannot be undone."
                >
                  <input type="hidden" name="id" value={review.id} />
                </ActionForm>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination
        page={query.page}
        pageCount={pageCount}
        hrefFor={(number) => `/admin/reviews?status=${status}&page=${number}`}
      />
    </AdminPage>
  );
}
