import type { ReactNode } from "react";
import type { ActionResult } from "@/lib/action-result";
import { cx } from "@/lib/cx";

/** Always present, so screen readers announce the text when it changes. */
export function FormMessage({ result, children }: { result: ActionResult; children?: ReactNode }) {
  return (
    <div role="status" className={cx("font-medium", result?.ok ? "text-olive" : "text-error")}>
      {result && (
        <p>
          {result.message} {result.ok && children}
        </p>
      )}
    </div>
  );
}
