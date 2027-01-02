import { StoreShell } from "@/components/layout/store-shell";

/** Steps before the admin area opens, in the shop's own frame. */
export default function AccessLayout({ children }: { children: React.ReactNode }) {
  return <StoreShell>{children}</StoreShell>;
}
