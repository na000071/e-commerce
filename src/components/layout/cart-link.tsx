import { cookies } from "next/headers";
import { countCartItems } from "@/server/cart/cart";
import { readCartOwner } from "@/server/cart/cart-owner";
import { NavLink } from "./nav-link";
import { reportError } from "@/server/report-error";

/** Visitors without a cart cause no database query. */
async function readCount(): Promise<number> {
  // Outside the try, because Next.js stops static rendering here by throwing.
  await cookies();
  try {
    const owner = await readCartOwner();
    if (!owner) return 0;
    return await countCartItems(owner);
  } catch (error) {
    // The count is a nicety: pages must still work if it cannot be read.
    reportError("Could not count cart items", error);
    return 0;
  }
}

export async function CartLink() {
  const count = await readCount();
  return (
    <NavLink
      href="/cart"
      aria-label={count > 0 ? `Cart, ${count} ${count === 1 ? "item" : "items"}` : undefined}
      className="inline-block py-3 whitespace-nowrap"
    >
      Cart{count > 0 && ` (${count})`}
    </NavLink>
  );
}
