import type { Category, VesselShape } from "./types";

/**
 * [PLACEHOLDER] SAMPLE DATA. Not real products, prices, sizes or stock.
 * Product types come from the project brief. Milestone 4 moves this into the database seed.
 */
export type ProductRecord = {
  slug: string;
  name: string;
  categorySlug: string;
  shape: VesselShape;
  isFeatured: boolean;
  /** ISO date, used by the "Newest" sort. */
  createdAt: string;
  variants: { id: string; name: string; priceCents: number; stock: number }[];
};

export const sampleCategories: Category[] = [
  {
    slug: "hammam-bath",
    name: "Hammam bath",
    description: "Black soap, clay and scrubs for the traditional Moroccan bath.",
    shape: "bowl",
  },
  {
    slug: "body-care",
    name: "Body care",
    description: "Butters, oils and lotions for after the bath.",
    shape: "jar",
  },
  {
    slug: "henna-and-powders",
    name: "Henna and powders",
    description: "Henna paste and beauty powders.",
    shape: "pouch",
  },
];

function sample(
  slug: string,
  name: string,
  categorySlug: string,
  shape: VesselShape,
  createdAt: string,
  sizes: [name: string, priceCents: number, stock: number][],
  isFeatured = false,
): ProductRecord {
  return {
    slug,
    name,
    categorySlug,
    shape,
    createdAt,
    isFeatured,
    variants: sizes.map(([size, priceCents, stock]) => ({
      id: `${slug}-${size.toLowerCase()}`,
      name: size,
      priceCents,
      stock,
    })),
  };
}

export const sampleProducts: ProductRecord[] = [
  sample("black-soap", "Moroccan black soap", "hammam-bath", "jar", "2026-01-01", [["Small", 1500, 40], ["Large", 2500, 12]], true),
  sample("ghassoul-clay", "Ghassoul clay", "hammam-bath", "bowl", "2026-01-02", [["Small", 1800, 30], ["Large", 3000, 0]], true),
  sample("body-scrub-one", "Body scrub one", "hammam-bath", "jar", "2026-01-03", [["Standard", 2200, 25]]),
  sample("body-scrub-two", "Body scrub two", "hammam-bath", "jar", "2026-01-04", [["Standard", 2400, 3]]),
  sample("body-butter-one", "Body butter one", "body-care", "jar", "2026-01-05", [["Small", 2000, 18], ["Large", 3500, 9]], true),
  sample("body-butter-two", "Body butter two", "body-care", "jar", "2026-01-06", [["Standard", 2800, 0]]),
  sample("body-oil-one", "Body oil one", "body-care", "bottle", "2026-01-07", [["Small", 2600, 22], ["Large", 4500, 4]], true),
  sample("body-oil-two", "Body oil two", "body-care", "bottle", "2026-01-08", [["Standard", 3200, 15]]),
  sample("body-lotion-one", "Body lotion one", "body-care", "bottle", "2026-01-09", [["Standard", 1900, 35]]),
  sample("body-lotion-two", "Body lotion two", "body-care", "bottle", "2026-01-10", [["Standard", 2100, 28]]),
  sample("henna-paste", "Henna paste", "henna-and-powders", "bowl", "2026-01-11", [["Standard", 1200, 50]]),
  sample("beauty-powder", "Beauty powder", "henna-and-powders", "pouch", "2026-01-12", [["Standard", 1600, 20]]),
];
