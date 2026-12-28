import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductGrid } from "@/components/product/product-card";
import { ProductGallery } from "@/components/product/product-gallery";
import { toPictures } from "@/components/product/product-media";
import { VariantPicker } from "@/components/product/variant-picker";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Container } from "@/components/ui/container";
import { site } from "@/content/site";
import { getProduct, listRelatedProducts } from "@/server/catalog/catalog";

type Props = PageProps<"/products/[slug]">;

// Always current, so price and stock changes appear at once.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return {};
  const description = `${product.name} from ${site.name}.`;
  return {
    title: product.name,
    description,
    openGraph: { title: product.name, description, siteName: site.name, type: "website" },
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const [product, related] = await Promise.all([getProduct(slug), listRelatedProducts(slug)]);
  if (!product) notFound();

  return (
    <Container className="pt-8 pb-20 md:pt-12 md:pb-28">
      <Breadcrumbs
        links={[
          { label: "Shop", href: "/shop" },
          { label: product.category.name, href: `/categories/${product.category.slug}` },
        ]}
        current={product.name}
      />

      <div className="mt-6 grid gap-10 md:grid-cols-[11fr_9fr] md:gap-16">
        <ProductGallery pictures={toPictures(product, product.images)} />
        <div>
          <h1 className="text-title">{product.name}</h1>
          <div className="mt-4">
            <VariantPicker variants={product.variants} />
          </div>
          {site.previewNotice && (
            <p className="mt-8 border-l-2 border-terracotta pl-4">Online ordering isn’t open yet.</p>
          )}
          <p className="mt-8 max-w-prose">{product.description}</p>
          <h2 className="mt-10 border-t border-line pt-8 text-heading">Ingredients</h2>
          <p className="mt-3 max-w-prose">{product.ingredients}</p>
          <h2 className="mt-10 border-t border-line pt-8 text-heading">How to use</h2>
          <p className="mt-3 max-w-prose">{product.directions}</p>
        </div>
      </div>

      <section className="mt-20 border-t border-line pt-12">
        <h2 className="text-title">Customer reviews</h2>
        <p className="mt-4 text-brown-soft">No reviews yet.</p>
      </section>

      {related.length > 0 && (
        <section className="mt-20 border-t border-line pt-12">
          <h2 className="mb-10 text-title">You may also like</h2>
          <ProductGrid products={related} headingLevel="h3" />
        </section>
      )}
    </Container>
  );
}
