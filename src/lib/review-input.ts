import { z } from "zod";

export const reviewInput = z.object({
  rating: z.coerce.number("Choose a rating.").int("Choose a rating.").min(1, "Choose a rating.").max(5, "Choose a rating."),
  title: z
    .string()
    .trim()
    .max(80, "Keep the title under 80 characters.")
    .transform((value) => value || null),
  body: z.string().trim().min(10, "Write at least a sentence.").max(2000, "Keep your review under 2,000 characters."),
});

export type ReviewInput = z.output<typeof reviewInput>;
