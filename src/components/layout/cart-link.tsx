import { countCartItems } from "@/server/cart/cart";
import { readCartKey } from "@/server/cart/cart-cookie";
import { NavLink } from "./nav-link";

/** Visitors without a cart cause no database query. */
async function readCount(): Promise<number> {
  const key = await readCartKey();
  if (!key) return 0;
  try {
    return await countCartItems(key);
  } catch (error) {
    // The count is a nicety: pages must still work if it cannot be read.
    console.error("Could not count cart items", error);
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
