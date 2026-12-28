import type { Metadata } from "next";
import { ProductListing } from "@/components/catalog/product-listing";
import { Container } from "@/components/ui/container";
import { site } from "@/content/site";
import { parseCatalogQuery } from "@/lib/catalog-query";
import { listCategories, listProducts } from "@/server/catalog/catalog";

export const metadata: Metadata = {
  title: "Shop",
  description: `Browse Moroccan bath and body care from ${site.name}.`,
};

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
