"use client";

import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { Link } from "@/components/ui/link";
import { cx } from "@/lib/cx";

/** Link that marks itself as current on its own page and any page beneath it. */
export function NavLink({
  href,
  className,
  ...props
}: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const pathname = usePathname();
  const isCurrent = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={isCurrent ? "page" : undefined}
      className={cx(
        "decoration-terracotta decoration-2 underline-offset-8 hover:underline aria-[current=page]:underline",
        className,
      )}
      {...props}
    />
  );
}
