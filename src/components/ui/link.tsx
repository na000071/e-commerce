"use client";

import NextLink, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";
import { createPortal } from "react-dom";

/**
 * Use this for every link. Pages are fetched when a link is clicked, not in the background for
 * every link on screen, which cost up to 18 extra requests per page and made nothing faster.
 */
export function Link({ children, ...props }: ComponentProps<typeof NextLink>) {
  return (
    <NextLink prefetch={false} {...props}>
      {children}
      <LoadingBar />
    </NextLink>
  );
}

/** Appears at the top of the window when the next page is slow. Screen readers hear the new page's title instead. */
function LoadingBar() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return createPortal(
    <span aria-hidden="true" data-loading-bar className="loading-bar fixed inset-x-0 top-0 z-20 h-1 bg-terracotta" />,
    document.body,
  );
}
