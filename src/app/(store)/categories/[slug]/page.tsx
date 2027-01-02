import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductListing } from "@/components/catalog/product-listing";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Container } from "@/components/ui/container";
import { site } from "@/content/site";
import { parseCatalogQuery, preferredHref } from "@/lib/catalog-query";
import { pageMetadata } from "@/lib/page-metadata";
import { getCategory, listProducts } from "@/server/catalog/catalog";

type Props = PageProps<"/categories/[slug]">;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const category = await getCategory((await params).slug);
  if (!category) return { title: site.notFoundTitle };
  const query = { ...parseCatalogQuery(await searchParams), category: undefined };
  return pageMetadata({
    title: category.name,
    description: category.description,
    path: preferredHref(`/categories/${category.slug}`, query),
  });
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const category = await getCategory((await params).slug);
  if (!category) notFound();

  const query = { ...parseCatalogQuery(await searchParams), category: undefined };
  const results = await listProducts({ ...query, category: category.slug });

  return (
    <Container className="py-8 md:py-12">
      <Breadcrumbs links={[{ label: "Shop", href: "/shop" }]} current={category.name} />
      <h1 className="mt-6 text-title">{category.name}</h1>
      <p className="mt-3 mb-10 max-w-prose text-lg text-brown-soft md:mb-14">{category.description}</p>
      <ProductListing basePath={`/categories/${category.slug}`} query={query} results={results} />
    </Container>
  );
}
