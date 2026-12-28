"use client";

import { useEffect, useRef } from "react";

/**
 * Moves focus to the result count after filters or pages change, so keyboard and
 * screen reader users land on the new results instead of losing their place.
 */
export function ResultsSummary({ resultKey, children }: { resultKey: string; children: string }) {
  const summary = useRef<HTMLParagraphElement>(null);
  const previousKey = useRef(resultKey);

  useEffect(() => {
    if (previousKey.current === resultKey) return;
    previousKey.current = resultKey;
    summary.current?.focus();
  }, [resultKey]);

  return (
    <p ref={summary} tabIndex={-1} className="scroll-mt-6 text-brown-soft outline-none">
      {children}
    </p>
  );
}
