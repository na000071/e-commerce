import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { PageNotice } from "@/app/admin/notices";
import { cx } from "@/lib/cx";
import { Notice } from "./notice";

/** Heading, way back and latest message shared by every admin page. */
export function AdminPage({
  title,
  back,
  actions,
  notice,
  children,
}: {
  title: string;
  back?: { label: string; href: string };
  actions?: ReactNode;
  notice?: PageNotice | null;
  children: ReactNode;
}) {
  return (
    <>
      {back && (
        <AdminLink href={back.href} className="inline-block py-2">
          Back to {back.label}
        </AdminLink>
      )}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-title break-words">{title}</h1>
        {actions}
      </div>
      {notice && <Notice key={notice.key}>{notice.text}</Notice>}
      {children}
    </>
  );
}

/** Loads the page only when it is opened: loading every link in a long list early would be wasteful. */
export function AdminLink({ className, ...props }: ComponentProps<typeof Link>) {
  return <Link prefetch={false} className={cx("underline underline-offset-4", className)} {...props} />;
}

/** Links that switch between views of the same page. */
export function Tabs({ label, tabs }: { label: string; tabs: { label: string; href: string; isCurrent: boolean }[] }) {
  return (
    <nav aria-label={label} className="mb-8">
      <ul className="flex flex-wrap gap-6">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
              prefetch={false}
              aria-current={tab.isCurrent ? "page" : undefined}
              className="inline-block py-2 decoration-terracotta decoration-2 underline-offset-8 hover:underline aria-[current=page]:font-medium aria-[current=page]:underline"
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Section({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cx("border-t border-line pt-8", className)}>
      <h2 className="mb-5 text-heading">{title}</h2>
      {children}
    </section>
  );
}

/** Scrolls sideways inside itself on small screens, by keyboard too. */
export function DataTable({
  caption,
  head,
  children,
}: {
  caption: string;
  /** Start a heading with ">" to align its numbers to the right. */
  head: string[];
  children: ReactNode;
}) {
  return (
    <div role="region" aria-label={caption} tabIndex={0} className="overflow-x-auto">
      <table className="w-full min-w-max border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-brown">
            {head.map((label) => (
              <th
                key={label}
                scope="col"
                className={cx("py-2.5 pr-6 font-medium last:pr-0", label.startsWith(">") && "text-right")}
              >
                {label.replace(">", "")}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <tr className="border-b border-line align-top">{children}</tr>;
}

export function Cell({ right, className, ...props }: ComponentProps<"td"> & { right?: boolean }) {
  return <td className={cx("max-w-80 py-3 pr-6 break-words last:pr-0", right && "text-right tabular-nums", className)} {...props} />;
}

export function Tag({ tone = "plain", children }: { tone?: "plain" | "alert"; children: ReactNode }) {
  return (
    <span
      className={cx(
        "inline-block border px-2 text-sm whitespace-nowrap",
        tone === "alert" ? "border-error font-medium text-error" : "border-control",
      )}
    >
      {children}
    </span>
  );
}
