"use client";

import { useState } from "react";
import { formatMoney } from "@/lib/money";
import type { SalesBar } from "@/server/reports/sales";

/** Dates are plain YYYY-MM-DD, so they are written out in UTC to stay on the same day. */
const dayName = new Intl.DateTimeFormat("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
const nameDay = (day: string) => dayName.format(new Date(`${day}T00:00:00Z`));
const nameBar = ({ firstDay, lastDay }: SalesBar) =>
  firstDay === lastDay ? nameDay(firstDay) : `${nameDay(firstDay)} to ${nameDay(lastDay)}`;
const countOrders = (count: number) => `${count} ${count === 1 ? "order" : "orders"}`;

/** A round number of dollars at or above the highest bar. */
function topOfScale(highestCents: number): number {
  const dollars = Math.max(highestCents / 100, 10);
  const power = 10 ** Math.floor(Math.log10(dollars));
  const step = [1, 2, 4, 5, 10].find((multiple) => multiple * power >= dollars) ?? 10;
  return step * power * 100;
}

const wholeDollars = (amount: number) => formatMoney(amount).replace(/\.00$/, "");

export function SalesChart({ bars, title }: { bars: SalesBar[]; title: string }) {
  const [active, setActive] = useState<number | null>(null);
  const top = topOfScale(Math.max(...bars.map(({ cents }) => cents)));
  const shown = active === null ? null : bars[active];
  const labelled = new Set([0, Math.floor((bars.length - 1) / 2), bars.length - 1]);

  return (
    <figure>
      <figcaption className="mb-4 font-medium">{title}</figcaption>
      <div aria-hidden="true" className="grid grid-cols-[auto_1fr] gap-x-3 text-sm text-brown-soft">
        <div className="relative h-56 text-right tabular-nums">
          {/* Holds the column open, because the labels themselves float. */}
          <span className="invisible">{wholeDollars(top)}</span>
          {[top, top / 2, 0].map((value) => (
            <span key={value} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(value / top) * 100}%` }}>
              {wholeDollars(value)}
            </span>
          ))}
        </div>
        <div className="relative h-56" onPointerLeave={() => setActive(null)}>
          {[100, 50].map((height) => (
            <div key={height} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${height}%` }} />
          ))}
          <div className="absolute inset-0 flex items-end border-b border-control">
            {bars.map((bar, index) => (
              <div
                key={bar.firstDay}
                onPointerEnter={() => setActive(index)}
                onPointerDown={() => setActive(index)}
                className="flex h-full flex-1 items-end justify-center px-px"
              >
                <div
                  className={`w-full max-w-6 rounded-t-sm forced-colors:bg-[CanvasText] ${index === active ? "bg-terracotta-dark" : "bg-terracotta"}`}
                  style={{ height: `${(bar.cents / top) * 100}%` }}
                />
              </div>
            ))}
          </div>
          {shown && active !== null && (
            <div
              className="pointer-events-none absolute -top-3 z-10 border border-control bg-ivory px-3 py-2 whitespace-nowrap text-brown"
              style={
                active < bars.length / 2
                  ? { left: `${((active + 1) / bars.length) * 100}%` }
                  : { right: `${(1 - active / bars.length) * 100}%` }
              }
            >
              <strong className="block text-base font-medium">{formatMoney(shown.cents)}</strong>
              {nameBar(shown)}, {countOrders(shown.orders)}
            </div>
          )}
        </div>
        <div />
        <div className="mt-2 flex justify-between">
          {bars.map((bar, index) => labelled.has(index) && <span key={bar.firstDay}>{nameDay(bar.firstDay)}</span>)}
        </div>
      </div>
      <details className="mt-4">
        <summary className="cursor-pointer py-2 underline underline-offset-4">Show these sales as a table</summary>
        <table className="mt-2 text-left">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr className="border-b border-brown">
              <th scope="col" className="py-2 pr-10 font-medium">
                When
              </th>
              <th scope="col" className="py-2 pr-10 text-right font-medium">
                Orders
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Sales
              </th>
            </tr>
          </thead>
          <tbody>
            {bars.map((bar) => (
              <tr key={bar.firstDay} className="border-b border-line">
                <td className="py-1.5 pr-10">{nameBar(bar)}</td>
                <td className="py-1.5 pr-10 text-right tabular-nums">{bar.orders}</td>
                <td className="py-1.5 text-right tabular-nums">{formatMoney(bar.cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
