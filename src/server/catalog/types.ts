export type VesselShape = "jar" | "bottle" | "bowl" | "pouch";

/** A real photograph, or a drawn stand-in until one is supplied. */
export type ProductImage =
  | { kind: "photo"; src: string; alt: string }
  | { kind: "placeholder"; shape: VesselShape; closeUp?: boolean; alt: string };

export type Availability = "in_stock" | "low_stock" | "out_of_stock";

export type Category = {
  slug: string;
  name: string;
  description: string;
  shape: VesselShape;
};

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
  image: ProductImage;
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
