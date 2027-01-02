import { z } from "zod";

/** What the customer agreed to, kept with the attempt and copied into the order once it is paid. */
export const snapshotSchema = z.object({
  lines: z
    .array(
      z.object({
        variantId: z.string(),
        sku: z.string(),
        productName: z.string(),
        /** Empty when the product comes in only one size. */
        variantName: z.string(),
        unitPriceCents: z.number().int(),
        quantity: z.number().int(),
      }),
    )
    .min(1),
  address: z.object({
    fullName: z.string(),
    line1: z.string(),
    line2: z.string().nullable(),
    city: z.string(),
    region: z.string(),
    postalCode: z.string(),
    phone: z.string().nullable(),
  }),
  shippingMethod: z.string(),
  couponCode: z.string().nullable(),
});

export type Snapshot = z.infer<typeof snapshotSchema>;
