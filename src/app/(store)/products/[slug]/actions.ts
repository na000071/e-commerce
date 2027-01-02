"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { reviewInput } from "@/lib/review-input";
import { requireUser } from "@/server/auth/session";
import { addReview } from "@/server/reviews/reviews";
import { runAction } from "@/server/run-action";
import { parseInput } from "@/server/validation";

export async function addReviewAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const slug = String(form.get("slug") ?? "");
  const user = await requireUser(`/products/${encodeURIComponent(slug)}`);
  return runAction(
    "Thank you. Your review will appear once we’ve read it.",
    async () => addReview(user.id, slug, parseInput(reviewInput, Object.fromEntries(form))),
    () => revalidatePath("/products/[slug]", "page"),
  );
}
