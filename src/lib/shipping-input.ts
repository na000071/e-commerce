import { z } from "zod";
import { provinces } from "./canada";

const codes = provinces.map(({ code }) => code);
const days = z.int("Enter whole days.").min(0).max(365).nullable();

const rateInput = z
  .object({
    /** Present when changing an existing method. */
    id: z.string().optional(),
    name: z.string().trim().min(1, "Enter a name.").max(60),
    priceCents: z.int("Enter a price such as 9.50, or 0.").min(0).max(1_000_000),
    freeOverCents: z.int("Enter an amount such as 75.00.").min(1).max(10_000_000).nullable(),
    minDays: days,
    maxDays: days,
    isActive: z.boolean(),
  })
  .superRefine(({ minDays, maxDays }, context) => {
    if ((minDays === null) !== (maxDays === null)) {
      context.addIssue({ code: "custom", path: ["maxDays"], message: "Fill in both, or leave both empty." });
    } else if (minDays !== null && maxDays !== null && maxDays < minDays) {
      context.addIssue({ code: "custom", path: ["maxDays"], message: "This is less than the fastest time." });
    }
  });

export const shippingZoneInput = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(60),
  /** Empty covers every province no other area names. */
  regions: z.array(z.enum(codes)),
  rates: z.array(rateInput).max(10),
});

export type ShippingZoneInput = z.input<typeof shippingZoneInput>;
