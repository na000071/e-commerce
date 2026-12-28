import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { NavLink } from "./nav-link";

const { usePathname } = vi.hoisted(() => ({ usePathname: vi.fn<() => string>() }));
vi.mock("next/navigation", () => ({ usePathname }));

test.each([
  ["/shop", "page"],
  ["/shop/black-soap", "page"],
  ["/shopping", null],
  ["/", null],
])("on %s the Shop link has aria-current=%s", (pathname, expected) => {
  usePathname.mockReturnValue(pathname);
  render(<NavLink href="/shop">Shop</NavLink>);
  expect(screen.getByRole("link").getAttribute("aria-current")).toBe(expected);
});
