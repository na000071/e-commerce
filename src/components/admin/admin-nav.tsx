"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { label: "Overview", href: "/admin" },
  { label: "Orders", href: "/admin/orders" },
  { label: "Products", href: "/admin/products" },
  { label: "Categories", href: "/admin/categories" },
  { label: "Stock", href: "/admin/stock" },
  { label: "Customers", href: "/admin/customers" },
  { label: "Reviews", href: "/admin/reviews" },
  { label: "Discounts", href: "/admin/discounts" },
  { label: "Delivery", href: "/admin/delivery" },
  { label: "Activity", href: "/admin/activity" },
];

function Links({ pathname }: { pathname: string }) {
  return (
    <ul>
      {items.map(({ label, href }) => {
        const isCurrent = pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));
        return (
          <li key={href}>
            <Link
              href={href}
              prefetch={false}
              aria-current={isCurrent ? "page" : undefined}
              className="block border-l-2 border-transparent px-4 py-2.5 hover:bg-sand aria-[current=page]:border-terracotta aria-[current=page]:bg-sand aria-[current=page]:font-medium"
            >
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin">
      <div className="hidden lg:block">
        <Links pathname={pathname} />
      </div>
      {/* A new key closes the menu after moving to another page. */}
      <details key={pathname} className="border border-line lg:hidden">
        <summary className="min-h-12 cursor-pointer px-4 py-2.5 font-medium">Menu</summary>
        <Links pathname={pathname} />
      </details>
    </nav>
  );
}
