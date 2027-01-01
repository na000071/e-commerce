import type { Page } from "@playwright/test";
import { accessibilityProblems } from "./accessibility";
import { expect, replay, test } from "./visitor";

async function addProduct(page: Page, slug: string, quantity = "1") {
  await page.goto(`/products/${slug}`);
  await page.getByLabel("Quantity").selectOption(quantity);
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByText("Added to your cart.")).toBeVisible();
}

const row = (page: Page, label: string) => page.locator("dl > div").filter({ hasText: label }).locator("dd");

test("a shopper can fill, change, discount and empty a cart", async ({ page }) => {
  await addProduct(page, "black-soap", "2");
  await expect(page.getByRole("link", { name: "Cart, 2 items" })).toBeVisible();
  await addProduct(page, "henna-paste");

  await page.getByRole("link", { name: "View cart" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your cart");
  await expect(row(page, "Subtotal")).toHaveText("$42.00");

  await page.getByLabel("Quantity of Moroccan black soap, Small").selectOption("4");
  await expect(row(page, "Subtotal")).toHaveText("$72.00");
  await expect(page.getByRole("link", { name: "Cart, 5 items" })).toBeVisible();

  await page.getByLabel("Discount code").fill("wrong");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("This code isn’t valid.")).toBeVisible();
  await expect(page.getByLabel("Discount code")).toHaveValue("wrong");
  await page.getByLabel("Discount code").fill("sample10");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(row(page, "Discount")).toHaveText("-$7.20");

  await page.getByLabel("Deliver to").selectOption("ON");
  await page.getByRole("button", { name: "Estimate" }).click();
  await expect(row(page, "Delivery, from")).toHaveText("$10.00");
  await expect(row(page, "Estimated total before tax")).toHaveText("$74.80");
  expect(await accessibilityProblems(page)).toEqual([]);

  // The cart survives closing the page.
  await page.reload();
  await expect(row(page, "Estimated total before tax")).toHaveText("$74.80");

  await page.getByRole("button", { name: "Remove Henna paste" }).click();
  await expect(page.getByText("Item removed.")).toBeVisible();
  await expect(page.locator("*:focus")).toContainText("Item removed.");
  await page.getByRole("button", { name: "Remove Moroccan black soap, Small" }).click();
  await expect(page.getByText("Your cart is empty.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Cart", exact: true })).toBeVisible();
});

test("asking for more than the stock is refused, and the old quantity returns", async ({ page }) => {
  await addProduct(page, "body-scrub-two", "2");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByText(/Only 3 left/)).toBeVisible();

  await page.goto("/cart");
  const quantity = page.getByLabel("Quantity of Body scrub two");
  await quantity.selectOption("9");
  await expect(page.getByText(/Only 3 left/)).toBeVisible();
  await expect(quantity).toHaveValue("2");

  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("altered requests cannot change the price or the limits", async ({ page }) => {
  await page.goto("/products/henna-paste");
  // What someone could do with the browser's developer tools.
  await page.evaluate(() => {
    const form = document.querySelector("main form");
    form?.insertAdjacentHTML("beforeend", '<input type="hidden" name="priceCents" value="1">');
    const option = form?.querySelector("option");
    if (option) option.value = "-5";
  });
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.locator("main form")).not.toContainText("Added to your cart.");
  await expect(page.getByRole("link", { name: "Cart", exact: true })).toBeVisible();

  await page.getByLabel("Quantity").selectOption("2");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByText("Added to your cart.")).toBeVisible();
  await page.goto("/cart");
  await expect(row(page, "Subtotal")).toHaveText("$24.00");
});

test("the cart cookie is hidden from scripts and other sites", async ({ page, context }) => {
  await addProduct(page, "henna-paste");
  const cookie = (await context.cookies()).find(({ name }) => name === "kanz_cart");
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });
  expect(await page.evaluate(() => document.cookie)).not.toContain("kanz_cart");
});

test("guessing discount codes is stopped, even when the last guess is right", async ({ page }) => {
  await addProduct(page, "henna-paste");
  await page.goto("/cart");
  const reply = page.locator("section").filter({ hasText: "Order summary" }).getByRole("status").first();
  const firstGuess = page.waitForRequest((request) => request.method() === "POST");
  await page.getByLabel("Discount code").fill("GUESS");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(reply).toHaveText("This code isn’t valid.");
  for (const text of await replay(page, await firstGuess, 19)) expect(text).toContain("This code isn’t valid.");
  await page.getByLabel("Discount code").fill("SAMPLE10");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(reply).toContainText("Too many attempts");
});
