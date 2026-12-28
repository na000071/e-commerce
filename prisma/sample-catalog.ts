import type { PrismaClient } from "../src/generated/prisma/client";
import { toSearchText } from "../src/lib/search-text";

/**
 * [PLACEHOLDER] SAMPLE DATA. Not real products, prices, sizes or stock.
 * Product types come from the project brief.
 */
type SampleProduct = {
  slug: string;
  name: string;
  categorySlug: string;
  isFeatured: boolean;
  createdAt: string;
  variants: { sku: string; name: string; priceCents: number; stock: number }[];
};

const sampleCategories = [
  {
    slug: "hammam-bath",
    name: "Hammam bath",
    description: "Black soap, clay and scrubs for the traditional Moroccan bath.",
  },
  {
    slug: "body-care",
    name: "Body care",
    description: "Butters, oils and lotions for after the bath.",
  },
  {
    slug: "henna-and-powders",
    name: "Henna and powders",
    description: "Henna paste and beauty powders.",
  },
];

function sample(
  slug: string,
  name: string,
  categorySlug: string,
  createdAt: string,
  sizes: [name: string, priceCents: number, stock: number][],
  isFeatured = false,
): SampleProduct {
  return {
    slug,
    name,
    categorySlug,
    createdAt,
    isFeatured,
    variants: sizes.map(([size, priceCents, stock]) => ({
      sku: `SAMPLE-${slug}-${size}`.toUpperCase(),
      name: size,
      priceCents,
      stock,
    })),
  };
}

const sampleProducts: SampleProduct[] = [
  sample("black-soap", "Moroccan black soap", "hammam-bath", "2026-01-01", [["Small", 1500, 40], ["Large", 2500, 12]], true),
  sample("ghassoul-clay", "Ghassoul clay", "hammam-bath", "2026-01-02", [["Small", 1800, 30], ["Large", 3000, 0]], true),
  sample("body-scrub-one", "Body scrub one", "hammam-bath", "2026-01-03", [["Standard", 2200, 25]]),
  sample("body-scrub-two", "Body scrub two", "hammam-bath", "2026-01-04", [["Standard", 2400, 3]]),
  sample("body-butter-one", "Body butter one", "body-care", "2026-01-05", [["Small", 2000, 18], ["Large", 3500, 9]], true),
  sample("body-butter-two", "Body butter two", "body-care", "2026-01-06", [["Standard", 2800, 0]]),
  sample("body-oil-one", "Body oil one", "body-care", "2026-01-07", [["Small", 2600, 22], ["Large", 4500, 4]], true),
  sample("body-oil-two", "Body oil two", "body-care", "2026-01-08", [["Standard", 3200, 15]]),
  sample("body-lotion-one", "Body lotion one", "body-care", "2026-01-09", [["Standard", 1900, 35]]),
  sample("body-lotion-two", "Body lotion two", "body-care", "2026-01-10", [["Standard", 2100, 28]]),
  sample("henna-paste", "Henna paste", "henna-and-powders", "2026-01-11", [["Standard", 1200, 50]]),
  sample("beauty-powder", "Beauty powder", "henna-and-powders", "2026-01-12", [["Standard", 1600, 20]]),
];

/** Adds the sample catalogue. Safe to run again: existing sample products are left as they are. */
export async function seedSampleCatalog(db: PrismaClient): Promise<void> {
  for (const [position, { slug, name, description }] of sampleCategories.entries()) {
    await db.category.upsert({
      where: { slug },
      update: {},
      create: { slug, name, description, position, searchText: toSearchText(name) },
    });
  }

  for (const { slug, name, categorySlug, isFeatured, createdAt, variants } of sampleProducts) {
    await db.product.upsert({
      where: { slug },
      update: {},
      create: {
        slug,
        name,
        isFeatured,
        status: "ACTIVE",
        createdAt: new Date(createdAt),
        searchText: toSearchText(name),
        description: "[PLACEHOLDER] Product description to be supplied.",
        ingredients: "[PLACEHOLDER] Full ingredient list to be supplied from the product label.",
        directions: "[PLACEHOLDER] Directions and warnings to be supplied from the product label.",
        category: { connect: { slug: categorySlug } },
        variants: {
          create: variants.map((variant, position) => ({
            name: variant.name,
            sku: variant.sku,
            priceCents: variant.priceCents,
            position,
            inventory: { create: { onHand: variant.stock } },
            movements: variant.stock
              ? { create: { delta: variant.stock, reason: "INITIAL", note: "Sample data" } }
              : undefined,
          })),
        },
      },
    });
  }
}
