import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

/** Crops its content to the brand arch. Use for one key image per view, not for every picture. */
export function ArchFrame({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cx("mask-arch relative aspect-[4/5] overflow-hidden bg-sand", className)}
      {...props}
    />
  );
}
