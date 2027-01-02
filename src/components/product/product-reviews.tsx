import Link from "next/link";
import type { ReactNode } from "react";
import { formatOrderDate } from "@/components/order/order-details";
import type { listProductReviews } from "@/server/reviews/reviews";
import { Stars } from "./stars";

/** Only real reviews, from customers who bought the product. */
export function ProductReviews({
  summary: { reviews, average, count },
  children,
}: {
  summary: Awaited<ReturnType<typeof listProductReviews>>;
  /** What this visitor can do, such as write one. */
  children?: ReactNode;
}) {
  return (
    <section aria-labelledby="reviews-title" className="mt-20 border-t border-line pt-12">
      <h2 id="reviews-title" className="text-title">
        Customer reviews
      </h2>
      {count === 0 || average === null ? (
        <p className="mt-4 text-brown-soft">No reviews yet.</p>
      ) : (
        <>
          <p className="mt-4">
            <Stars rating={average} /> {average.toFixed(1)} out of 5, from {count} {count === 1 ? "review" : "reviews"}
          </p>
          <ul className="mt-8 grid gap-10 md:grid-cols-2">
            {reviews.map((review) => (
              <li key={review.id} className="border-l-2 border-line pl-5">
                <Stars rating={review.rating} />
                {review.title && <h3 className="mt-1 text-heading break-words">{review.title}</h3>}
                <p className="mt-2 max-w-prose break-words whitespace-pre-line">{review.body}</p>
                <p className="mt-3 text-sm text-brown-soft">
                  {review.name}, {formatOrderDate(review.createdAt)}
                </p>
              </li>
            ))}
          </ul>
          {count > reviews.length && <p className="mt-8 text-brown-soft">Showing the latest {reviews.length}.</p>}
        </>
      )}
      {children}
    </section>
  );
}

export function SignInToReview({ slug }: { slug: string }) {
  return (
    <p className="mt-8">
      Bought this?{" "}
      <Link
        href={`/sign-in?next=${encodeURIComponent(`/products/${slug}`)}`}
        prefetch={false}
        className="underline underline-offset-4"
      >
        Sign in to review it
      </Link>
      .
    </p>
  );
}
