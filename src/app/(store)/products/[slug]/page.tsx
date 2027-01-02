import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductGrid } from "@/components/product/product-card";
import { ProductGallery } from "@/components/product/product-gallery";
import { toPictures } from "@/components/product/product-media";
import { ProductReviews, SignInToReview } from "@/components/product/product-reviews";
import { PurchaseForm } from "@/components/product/purchase-form";
import { ReviewForm } from "@/components/product/review-form";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Container } from "@/components/ui/container";
import { StructuredData } from "@/components/ui/structured-data";
import { site } from "@/content/site";
import { env } from "@/env";
import { pageMetadata } from "@/lib/page-metadata";
import { productData } from "@/lib/structured-data";
import { getCurrentUser } from "@/server/auth/session";
import { getProduct, listRelatedProducts } from "@/server/catalog/catalog";
import { listProductReviews, reviewState } from "@/server/reviews/reviews";
import { addToCartAction } from "../../cart/actions";
import { addReviewAction } from "./actions";

type Props = PageProps<"/products/[slug]">;

// Always current, so price and stock changes appear at once.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return { title: site.notFoundTitle };
  return pageMetadata({
    title: product.name,
    description: product.description || `${product.name} from ${site.name}.`,
    path: `/products/${product.slug}`,
    image: product.images[0],
  });
}

/** Shows nothing until the shop has written the text. Line breaks are kept. */
function Details({ title, text }: { title: string; text: string }) {
  if (!text) return null;
  return (
    <>
      <h2 className="mt-10 border-t border-line pt-8 text-heading">{title}</h2>
      <p className="mt-3 max-w-prose whitespace-pre-line">{text}</p>
    </>
  );
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const [product, related, reviews, mayReview] = await Promise.all([
    getProduct(slug),
    listRelatedProducts(slug),
    listProductReviews(slug),
    user && reviewState(user.id, slug),
  ]);
  if (!product) notFound();

  return (
    <Container className="pt-8 pb-20 md:pt-12 md:pb-28">
      <StructuredData data={productData(product, reviews, env.SITE_URL)} />
      <Breadcrumbs
        links={[
          { label: "Shop", href: "/shop" },
          { label: product.category.name, href: `/categories/${product.category.slug}` },
        ]}
        current={product.name}
      />

      <div className="mt-6 grid grid-cols-1 gap-10 md:grid-cols-[11fr_9fr] md:gap-16">
        <ProductGallery pictures={toPictures(product, product.images)} />
        <div>
          <h1 className="text-title">{product.name}</h1>
          <div className="mt-4">
            <PurchaseForm variants={product.variants} action={addToCartAction} />
          </div>
          {product.description && <p className="mt-8 max-w-prose whitespace-pre-line">{product.description}</p>}
          <Details title="Ingredients" text={product.ingredients} />
          <Details title="How to use" text={product.directions} />
        </div>
      </div>

      <ProductReviews summary={reviews}>
        {!user && <SignInToReview slug={slug} />}
        {mayReview === "can-review" && <ReviewForm slug={slug} action={addReviewAction} />}
        {mayReview === "waiting" && (
          <p role="status" className="mt-8">
            Thank you. Your review will appear once we’ve read it.
          </p>
        )}
      </ProductReviews>

      {related.length > 0 && (
        <section className="mt-20 border-t border-line pt-12">
          <h2 className="mb-10 text-title">You may also like</h2>
          <ProductGrid products={related} headingLevel="h3" />
        </section>
      )}
    </Container>
  );
}
