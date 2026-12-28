import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { listCategories, listFeaturedProducts } from "@/server/catalog/catalog";
import HomePage from "./page";

test("the homepage links to every category and featured product", async () => {
  render(await HomePage());
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);

  const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
  for (const category of await listCategories()) {
    expect(hrefs).toContain(`/categories/${category.slug}`);
  }
  for (const product of await listFeaturedProducts()) {
    expect(hrefs).toContain(`/products/${product.slug}`);
  }
});
