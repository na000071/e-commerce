import "server-only";
import type { ActionResult } from "@/lib/action-result";
import { AppError } from "./errors";
import { reportError } from "./report-error";

/**
 * Turns the outcome of a form action into a message. Call redirect() outside it, because
 * Next.js redirects by throwing.
 */
export async function runAction(
  successMessage: string,
  work: () => Promise<void>,
  /** Runs after success and after an expected refusal, but not after an outage. */
  refresh?: () => void,
): Promise<NonNullable<ActionResult>> {
  let result: NonNullable<ActionResult>;
  try {
    await work();
    result = { ok: true, message: successMessage };
  } catch (error) {
    if (!(error instanceof AppError)) {
      reportError("Form action failed", error);
      return { ok: false, message: "Something went wrong on our side. Please try again." };
    }
    result = { ok: false, message: error.message, fields: error.fields };
  }
  refresh?.();
  return result;
}
