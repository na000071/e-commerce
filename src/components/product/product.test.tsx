import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import type { ProductVariant } from "@/server/catalog/types";
import { ProductCard } from "./product-card";
import { ProductGallery } from "./product-gallery";
import { VariantPicker } from "./variant-picker";

const small: ProductVariant = { id: "s", name: "Small", priceCents: 1500, availability: "out_of_stock" };
const large: ProductVariant = { id: "l", name: "Large", priceCents: 2500, availability: "in_stock" };

test("the size choice starts on an available size and updates price and availability", () => {
  render(<VariantPicker variants={[small, large]} />);
  expect(screen.getByRole("status").textContent).toBe("$25.00In stock");
  fireEvent.click(screen.getByRole("radio", { name: "Small, out of stock" }));
  expect(screen.getByRole("status").textContent).toBe("$15.00Out of stock");
});

test("a product with one size shows no size choice", () => {
  render(<VariantPicker variants={[large]} />);
  expect(screen.queryByRole("radio")).toBeNull();
});

test("the gallery switches pictures", () => {
  render(
    <ProductGallery
      images={[
        { kind: "placeholder", shape: "jar", alt: "Front" },
        { kind: "placeholder", shape: "jar", alt: "Texture", closeUp: true },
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
        image: { kind: "placeholder", shape: "bowl", alt: "" },
        fromPriceCents: 1800,
        hasSeveralPrices: true,
        isAvailable: false,
      }}
    />,
  );
  expect(screen.getByText(/From \$18\.00/)).toBeTruthy();
  expect(screen.getByText("Out of stock")).toBeTruthy();
});
