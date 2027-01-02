import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import type { ProductVariant } from "@/server/catalog/types";
import { ProductCard } from "./product-card";
import { ProductGallery } from "./product-gallery";
import { PurchaseForm } from "./purchase-form";

const small: ProductVariant = { id: "s", name: "Small", priceCents: 1500, availability: "out_of_stock" };
const large: ProductVariant = { id: "l", name: "Large", priceCents: 2500, availability: "in_stock" };

test("the size choice starts on an available size and updates price and availability", () => {
  render(<PurchaseForm variants={[small, large]} action={vi.fn()} />);
  expect(screen.getAllByRole("status")[0]?.textContent).toBe("$25.00In stock");
  fireEvent.click(screen.getByRole("radio", { name: "Small, out of stock" }));
  expect(screen.getAllByRole("status")[0]?.textContent).toBe("$15.00Out of stock");
  expect(screen.getByRole("button", { name: "Out of stock" }).hasAttribute("disabled")).toBe(true);
});

test("a product with one size shows no size choice", () => {
  render(<PurchaseForm variants={[large]} action={vi.fn()} />);
  expect(screen.queryByRole("radio")).toBeNull();
});

test("the gallery switches pictures", () => {
  render(
    <ProductGallery
      pictures={[
        { placeholder: "jar", alt: "Front" },
        { src: "/texture.jpg", alt: "Texture" },
      ]}
    />,
  );
  expect(screen.getByRole("img", { name: "Front" })).toBeTruthy();
  const second = screen.getByRole("button", { name: "Show picture 2 of 2" });
  fireEvent.click(second);
  expect(screen.getByRole("img", { name: "Texture" })).toBeTruthy();
  expect(second.getAttribute("aria-pressed")).toBe("true");
});

test("a card says when a product is sold out and when prices vary", () => {
  render(
    <ProductCard
      headingLevel="h3"
      product={{
        slug: "clay",
        name: "Clay",
        image: null,
        fromPriceCents: 1800,
        hasSeveralPrices: true,
        isAvailable: false,
      }}
    />,
  );
  expect(screen.getByText(/From \$18\.00/)).toBeTruthy();
  expect(screen.getByText("Out of stock")).toBeTruthy();
});

test("Add to cart sends only the size and quantity, and shows the reply", async () => {
  const action = vi.fn(async (_previous: unknown, form: FormData) => {
    void form;
    return { ok: false, message: "Only 3 left." };
  });
  render(<PurchaseForm variants={[small, large]} action={action} />);
  fireEvent.change(screen.getByLabelText("Quantity"), { target: { value: "4" } });
  fireEvent.click(screen.getByRole("button", { name: "Add to cart" }));

  expect(await screen.findByText("Only 3 left.")).toBeTruthy();
  const form = action.mock.calls[0]?.[1];
  expect(Object.fromEntries(form ?? [])).toEqual({ variantId: "l", quantity: "4" });
  // The shopper's choices stay in place to be corrected.
  expect((screen.getByLabelText("Quantity") as HTMLSelectElement).value).toBe("4");
});
