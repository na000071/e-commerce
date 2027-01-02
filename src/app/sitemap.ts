import type { MetadataRoute } from "next";
import { placeholderPages } from "@/content/pages";
import { env } from "@/env";
import { listCategories, listProductAddresses } from "@/server/catalog/catalog";

// Always current, so new products are found soon.
export const dynamic = "force-dynamic";

/** Every page that search engines should know about. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, products] = await Promise.all([listCategories(), listProductAddresses()]);
  const pages = ["/", "/shop", ...Object.keys(placeholderPages).map((page) => `/${page}`)];
  return [
    ...[...pages, ...categories.map(({ slug }) => `/categories/${slug}`)].map((path) => ({
      url: new URL(path, env.SITE_URL).href,
    })),
    ...products.map(({ slug, updatedAt }) => ({
      url: new URL(`/products/${slug}`, env.SITE_URL).href,
      lastModified: updatedAt,
    })),
  ];
}
