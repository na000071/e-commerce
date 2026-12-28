import type { ComponentProps } from "react";

/** Eight-point star from Moroccan tilework. Decorative, so hidden from screen readers. */
export function StarMark(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true" {...props}>
      <rect x="5.5" y="5.5" width="13" height="13" />
      <rect x="5.5" y="5.5" width="13" height="13" transform="rotate(45 12 12)" />
    </svg>
  );
}
