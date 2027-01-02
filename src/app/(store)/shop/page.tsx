import type { Metadata } from "next";
import { ProductListing } from "@/components/catalog/product-listing";
import { Container } from "@/components/ui/container";
import { site } from "@/content/site";
import { parseCatalogQuery, preferredHref } from "@/lib/catalog-query";
import { pageMetadata } from "@/lib/page-metadata";
import { listCategories, listProducts } from "@/server/catalog/catalog";

export async function generateMetadata({ searchParams }: PageProps<"/shop">): Promise<Metadata> {
  return pageMetadata({
    title: "Shop",
    description: `Browse Moroccan bath and body care from ${site.name}.`,
    path: preferredHref("/shop", parseCatalogQuery(await searchParams)),
  });
}

export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const query = parseCatalogQuery(await searchParams);
  const [results, categories] = await Promise.all([listProducts(query), listCategories()]);

  return (
    <Container className="py-12 md:py-16">
      <h1 className="mb-10 text-title md:mb-14">Shop</h1>
      <ProductListing basePath="/shop" query={query} results={results} categories={categories} />
    </Container>
  );
}
