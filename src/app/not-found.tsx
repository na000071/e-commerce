import type { Metadata } from "next";
import { NotFoundMessage } from "@/components/layout/not-found-message";
import { StoreShell } from "@/components/layout/store-shell";
import { site } from "@/content/site";

export const metadata: Metadata = { title: site.notFoundTitle };

/** For addresses outside the shop's own pages, which have no header and footer around them yet. */
export default function NotFound() {
  return (
    <StoreShell>
      <NotFoundMessage />
    </StoreShell>
  );
}
