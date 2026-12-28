import type { ReactNode } from "react";

export function SectionHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="max-w-2xl">
      <h2 className="text-title">{title}</h2>
      {children && <p className="mt-4 text-lg text-brown-soft">{children}</p>}
    </div>
  );
}
