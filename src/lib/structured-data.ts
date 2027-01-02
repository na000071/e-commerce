import { site } from "@/content/site";
import type { ProductDetail } from "@/server/catalog/types";

type Reviews = {
  average: number | null;
  count: number;
  reviews: { name: string; rating: number; title: string | null; body: string; createdAt: Date }[];
};

const address = (path: string, siteUrl: string) => new URL(path, siteUrl).href;
const dollars = (cents: number) => (cents / 100).toFixed(2);

/** Describes a product to search engines, which can then show its price, stock and rating. */
export function productData(product: ProductDetail, { average, count, reviews }: Reviews, siteUrl: string) {
  const url = address(`/products/${product.slug}`, siteUrl);
  const crumbs = [
    { name: "Shop", path: "/shop" },
    { name: product.category.name, path: `/categories/${product.category.slug}` },
    { name: product.name, path: `/products/${product.slug}` },
  ];
  const offers = product.variants.map((variant) => ({
    "@type": "Offer",
    name: variant.name,
    url,
    price: dollars(variant.priceCents),
    priceCurrency: "CAD",
    availability: `https://schema.org/${variant.availability === "out_of_stock" ? "OutOfStock" : "InStock"}`,
  }));
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        name: product.name,
        url,
        ...(product.description && { description: product.description }),
        ...(product.images.length > 0 && { image: product.images.map(({ src }) => address(src, siteUrl)) }),
        offers,
        ...(average !== null && {
          aggregateRating: { "@type": "AggregateRating", ratingValue: average.toFixed(1), reviewCount: count },
          review: reviews.map((review) => ({
            "@type": "Review",
            author: { "@type": "Person", name: review.name },
            datePublished: review.createdAt.toISOString().slice(0, 10),
            reviewRating: { "@type": "Rating", ratingValue: review.rating },
            ...(review.title && { name: review.title }),
            reviewBody: review.body,
          })),
        }),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: crumbs.map(({ name, path }, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name,
          item: address(path, siteUrl),
        })),
      },
    ],
  };
}

export const shopData = (siteUrl: string) => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  name: site.name,
  url: address("/", siteUrl),
});

/** Safe inside a script element: text such as a review can never close it. */
export const toScriptText = (data: object) => JSON.stringify(data).replace(/</g, "\\u003c");
