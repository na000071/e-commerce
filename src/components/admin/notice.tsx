"use client";

import { useEffect, useRef } from "react";

/** Says what just happened and takes the focus, because the page has changed around it. */
export function Notice({ children }: { children: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <p ref={ref} tabIndex={-1} role="status" className="mb-8 border-l-2 border-olive bg-sand px-4 py-3 font-medium">
      {children}
    </p>
  );
}
