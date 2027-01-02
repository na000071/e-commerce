import { z } from "zod";

/** Rules for admin catalogue forms. The server always applies them, whatever the browser sends. */

const slug = z
  .string()
  .trim()
  .max(80)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lower-case letters, numbers and single hyphens.");
const name = z.string().trim().min(1, "Enter a name.").max(120);
const longText = z.string().trim().max(5000);

export const categoryInput = z.object({
  slug,
  name,
  description: z.string().trim().max(500).default(""),
  position: z.int("Enter a whole number.").min(0).max(1000).default(0),
});

const variantInput = z.object({
  /** Present when changing an existing size. */
  id: z.string().optional(),
  name: z.string().trim().min(1, "Enter a size or version name.").max(60),
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9-]{0,59}$/, "Use letters, numbers and hyphens."),
  priceCents: z.int("Enter a price such as 18.50.").min(1, "Enter a price above zero.").max(10_000_000),
  weightGrams: z.int("Enter whole grams.").min(1).max(100_000).nullable().default(null),
  isActive: z.boolean().default(true),
});

export const productInput = z
  .object({
    slug,
    name,
    description: longText.default(""),
    ingredients: longText.default(""),
    directions: longText.default(""),
    status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).default("DRAFT"),
    isFeatured: z.boolean().default(false),
    categoryId: z.string().min(1, "Choose a category."),
    variants: z.array(variantInput).min(1, "Add at least one size or version.").max(50),
  })
  .superRefine((product, context) => {
    for (const key of ["name", "sku"] as const) {
      const seen = new Set<string>();
      product.variants.forEach((variant, index) => {
        const value = variant[key].toLowerCase();
        if (seen.has(value)) {
          context.addIssue({
            code: "custom",
            path: ["variants", index, key],
            message: "This is already used by another size of this product.",
          });
        }
        seen.add(value);
      });
    }
    if (product.status === "ACTIVE" && !product.variants.some((variant) => variant.isActive)) {
      context.addIssue({
        code: "custom",
        path: ["variants"],
        message: "A product on sale needs at least one active size.",
      });
    }
  });

export const stockAdjustmentInput = z
  .object({
    variantId: z.string().min(1),
    /** Positive adds units, negative removes them. */
    delta: z.int("Enter a whole number.").min(-100_000).max(100_000),
    reason: z.enum(["RESTOCK", "CORRECTION", "DAMAGE", "RETURN"]),
    note: z.string().trim().max(500).optional(),
  })
  .superRefine(({ delta, reason }, context) => {
    const wrongSign =
      (reason === "DAMAGE" && delta > 0) || ((reason === "RESTOCK" || reason === "RETURN") && delta < 0);
    if (delta === 0 || wrongSign) {
      context.addIssue({
        code: "custom",
        path: ["delta"],
        message: delta === 0 ? "Enter a change other than zero." : "The change does not match the reason.",
      });
    }
  });

export const lowStockInput = z.object({
  variantId: z.string().min(1),
  lowStockThreshold: z.int("Enter a whole number.").min(0).max(10_000),
});

export const maxProductImages = 8;
/** Hosts limit how much one request may carry. Browsers shrink larger photographs first. */
export const maxImageBytes = 4_000_000;
export const altText = z.string().trim().min(1, "Describe the picture.").max(200);

export type LowStockInput = z.input<typeof lowStockInput>;
export type ProductInput = z.input<typeof productInput>;
export type CategoryInput = z.input<typeof categoryInput>;
export type StockAdjustmentInput = z.input<typeof stockAdjustmentInput>;
