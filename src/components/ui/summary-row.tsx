import { cx } from "@/lib/cx";

/** One line of an order's totals. Goes inside a <dl>. */
export function SummaryRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cx("flex flex-wrap justify-between gap-x-6", strong && "border-t border-brown pt-4 text-lg font-medium")}>
      <dt>{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}
