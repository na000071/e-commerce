"use client";

import { usePathname } from "next/navigation";
import { Link } from "@/components/ui/link";

const items = [
  { label: "Your details", href: "/account" },
  { label: "Orders", href: "/account/orders" },
  { label: "Addresses", href: "/account/addresses" },
];

export function AccountNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Account">
      <ul className="flex gap-6 md:flex-col md:gap-0 md:border-b md:border-line md:pb-2">
        {items.map(({ label, href }) => {
          // "Your details" is only the account page itself, not the pages beneath it.
          const isCurrent = href === "/account" ? pathname === href : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={isCurrent ? "page" : undefined}
                className="inline-block py-2.5 decoration-terracotta decoration-2 underline-offset-8 hover:underline aria-[current=page]:font-medium aria-[current=page]:underline"
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
