import type { Page } from "@playwright/test";
import { expect, test } from "./visitor";

const summary = (page: Page, text: string | RegExp) => page.getByText(text).first();

async function openFilters(page: Page, isMobile: boolean) {
  if (isMobile) await page.getByRole("button", { name: /Filter and sort/ }).click();
}

test("filters combine, survive the Back button and can be cleared", async ({ page, isMobile }) => {
  await page.goto("/shop");
  await expect(summary(page, "Showing 1 to 9 of 12 products")).toBeVisible();

  await openFilters(page, isMobile);
  await page.getByLabel("Search").fill("body");
  await page.getByLabel("Sort by").selectOption("price-desc");
  await page.getByLabel("Lowest").fill("20");
  await page.getByLabel("In stock only").check();
  await page.getByRole("button", { name: "Show products" }).click();

  // Keyboard and screen reader users are taken to the new result count.
  await expect(summary(page, /^6 products$/)).toBeFocused();
  await expect(page.locator("main article h2").first()).toHaveText("Body oil two");
  await expect(page).toHaveURL(/q=body/);

  await page.getByLabel("Search").fill("nothing-like-this");
  await page.getByRole("button", { name: "Show products" }).click();
  await expect(summary(page, "No products match these filters.")).toBeVisible();

  await page.goBack();
  await expect(summary(page, /^6 products$/)).toBeVisible();
  await expect(page.getByLabel("Search")).toHaveValue("body");

  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(page).toHaveURL("/shop");
  await expect(page.getByLabel("Search")).toHaveValue("");
  await expect(page.getByLabel("In stock only")).not.toBeChecked();
});

test("page links keep the filters", async ({ page }) => {
  await page.goto("/shop?sort=name");
  await page.getByRole("link", { name: "Next" }).click();
  await expect(page).toHaveURL("/shop?sort=name&page=2");
  await expect(summary(page, "Showing 10 to 12 of 12 products")).toBeFocused();
  await expect(page.getByRole("link", { name: "Page 2" })).toHaveAttribute("aria-current", "page");
});

test("a shopper can go from the homepage to a product and choose a size", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Hammam bath" }).click();
  await expect(page).toHaveURL("/categories/hammam-bath");
  await expect(page.locator("main article")).toHaveCount(4);

  await page.getByRole("link", { name: "Ghassoul clay" }).click();
  await expect(page).toHaveURL("/products/ghassoul-clay");
  await expect(page).toHaveTitle("Ghassoul clay | Moroccan Kanz");
  const price = page.getByRole("status").first();
  await expect(price).toContainText("$18.00");

  await page.getByRole("radio", { name: "Small" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(price).toContainText("$30.00");
  await expect(price).toContainText("Out of stock");
  await expect(page.getByRole("button", { name: "Out of stock" })).toBeDisabled();
});

test("the chosen size stays visible in high-contrast mode, which removes the shop's colours", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/products/black-soap");
  const background = (size: string) =>
    page.getByText(size, { exact: true }).evaluate((label) => getComputedStyle(label).backgroundColor);
  expect(await background("Small")).not.toBe(await background("Large"));
  // Otherwise the browser paints a patch behind the letters, in the same colour as the letters.
  await expect(page.getByText("Small", { exact: true })).toHaveCSS("forced-color-adjust", "none");
});

test("unknown products and categories return a 404", async ({ page }) => {
  for (const path of ["/products/unknown", "/categories/unknown", "/constructor"]) {
    expect((await page.goto(path))?.status(), path).toBe(404);
    await expect(page).toHaveTitle("Page not found | Moroccan Kanz");
  }
});

test("every category and featured product on the homepage opens", async ({ page }) => {
  await page.goto("/");
  const hrefs = await page
    .locator('main a[href^="/products/"], main a[href^="/categories/"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
  expect(hrefs).toHaveLength(7);
  for (const href of hrefs) expect((await page.request.get(href)).status(), href).toBe(200);
});
