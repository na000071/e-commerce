import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import type { Actor } from "@/server/auth/actor";
import { requireAdminUser } from "@/server/auth/session";
import { runAction } from "@/server/run-action";

/** Checks the administrator, does the work, then opens the page whose address the work returns. */
export async function adminAction(work: (actor: Actor) => Promise<string>): Promise<ActionResult> {
  const actor = await requireAdminUser();
  let next = "/admin";
  const result = await runAction("", async () => {
    next = await work(actor);
  });
  // The shop shows products, prices and delivery too.
  revalidatePath("/", "layout");
  if (!result.ok) return result;
  redirect(next);
}
