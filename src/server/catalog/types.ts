export type ProductImage = { src: string; alt: string };

export type Availability = "in_stock" | "low_stock" | "out_of_stock";

export type Category = { slug: string; name: string; description: string };

/** What browsers may see. Exact stock counts stay on the server. */
export type ProductVariant = {
  id: string;
  name: string;
  priceCents: number;
  availability: Availability;
};

export type ProductSummary = {
  slug: string;
  name: string;
  /** Null until a photograph is uploaded. */
  image: ProductImage | null;
  fromPriceCents: number;
  hasSeveralPrices: boolean;
  isAvailable: boolean;
};

export type ProductDetail = {
  slug: string;
  name: string;
  category: Pick<Category, "slug" | "name">;
  description: string;
  ingredients: string;
  directions: string;
  images: ProductImage[];
  variants: ProductVariant[];
};
