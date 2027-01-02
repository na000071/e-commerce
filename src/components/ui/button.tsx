import type { ComponentProps } from "react";
import { Link } from "./link";
import { cx } from "@/lib/cx";

/** Use "light" on olive or brown backgrounds. */
type Variant = "primary" | "secondary" | "light";

const base =
  "inline-flex min-h-12 items-center justify-center border px-7 py-2.5 text-center font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";

const variants: Record<Variant, string> = {
  primary: "border-olive bg-olive text-ivory enabled:hover:bg-olive-dark [a&]:hover:bg-olive-dark",
  secondary:
    "border-brown text-brown enabled:hover:bg-brown enabled:hover:text-ivory [a&]:hover:bg-brown [a&]:hover:text-ivory",
  light: "border-ivory bg-ivory text-brown enabled:hover:bg-sand [a&]:hover:bg-sand",
};

export function Button({
  variant = "primary",
  type = "button",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return <button type={type} className={cx(base, variants[variant], className)} {...props} />;
}

/** Looks like a button but navigates, so it stays a real link. */
export function ButtonLink({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cx(base, variants[variant], className)} {...props} />;
}
