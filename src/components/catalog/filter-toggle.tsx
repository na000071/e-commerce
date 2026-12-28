"use client";

import { useId, useState, type ReactNode } from "react";
import { cx } from "@/lib/cx";

/** On small screens the filters sit behind a button. On larger ones they are always visible. */
export function FilterToggle({ activeCount, children }: { activeCount: number; children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();
  return (
    <div>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen(!isOpen)}
        className="min-h-12 w-full border border-brown px-5 font-medium md:hidden"
      >
        {isOpen ? "Hide filters" : "Filter and sort"}
        {activeCount > 0 && ` (${activeCount} active)`}
      </button>
      <div id={panelId} className={cx("mt-6 md:mt-0 md:block", !isOpen && "hidden")}>
        {children}
      </div>
    </div>
  );
}
