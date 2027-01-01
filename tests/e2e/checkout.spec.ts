import type { Page } from "@playwright/test";
import { accessibilityProblems } from "./accessibility";
import { addProduct, createAccount, row, signIn, waitForEmail } from "./shopper";
import { expect, test } from "./visitor";

async function fillAddress(page: Page, province = "ON") {
  await page.getByLabel("Full name").fill("Sara Sample");
  await page.getByLabel("Street address").fill("1 Sample Street");
  await page.getByLabel("City or town").fill("Ottawa");
  await page.getByLabel("Province or territory").selectOption(province);
  await page.getByLabel("Postal code").fill("K1A 0B1");
}

const toPayment = (page: Page) => page.getByRole("button", { name: "Continue to payment" }).click();
const paymentPage = (page: Page) => page.getByRole("heading", { name: "Stand-in payment page" });

/** The stand-in reports payments after 1.5 seconds, and the page checks every 2. */
const expectOrder = (page: Page) =>
  expect(page.getByRole("heading", { level: 1 })).toHaveText("Thank you for your order", { timeout: 10_000 });

test("a guest pays, sees their order, and nobody else can", async ({ page, browser }) => {
  const email = `${crypto.randomUUID()}@example.com`;
  await addProduct(page, "henna-paste", "3");
  await page.goto("/cart");
  await page.getByLabel("Discount code").fill("SAMPLE10");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(row(page, "Discount")).toHaveText("-$3.60");
  await page.getByRole("link", { name: "Checkout" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Checkout");
  await expect(page.getByText("Choose a province or territory to see delivery methods.")).toBeVisible();
  expect(await accessibilityProblems(page)).toEqual([]);

  await page.getByLabel("Email").fill(email);
  await fillAddress(page, "NU");
  await expect(page.getByRole("radio", { name: /northern/ })).toBeChecked();
  await expect(row(page, "Total before tax")).toHaveText("$62.40");
  await page.getByLabel("Province or territory").selectOption("ON");
  await expect(page.getByRole("radio", { name: /standard/ })).toBeChecked();
  await page.getByRole("radio", { name: /express/ }).check();
  await expect(row(page, "Total before tax")).toHaveText("$57.40");

  // A mistake keeps everything that was typed or chosen.
  await page.getByLabel("Postal code").fill("90210");
  await toPayment(page);
  await expect(page.getByText("Enter a Canadian postal code like K1A 0B1.")).toBeVisible();
  await expect(page.getByLabel("Postal code")).toBeFocused();
  await expect(page.getByLabel("Email")).toHaveValue(email);
  await expect(page.getByRole("radio", { name: /express/ })).toBeChecked();
  expect(await accessibilityProblems(page)).toEqual([]);

  await page.getByLabel("Postal code").fill("k1a0b1");
  await toPayment(page);
  await expect(paymentPage(page)).toBeVisible();
  await expect(page.getByText("Total: 6486")).toBeVisible(); // $57.40 and 13% tax
  await page.getByRole("button", { name: "Pay" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Confirming your payment");
  await expectOrder(page);
  await expect(row(page, "Tax")).toHaveText("$7.46");
  await expect(row(page, "Paid")).toHaveText("$64.86 CAD");
  await expect(page.getByText("K1A 0B1")).toBeVisible();
  await expect(page.getByRole("link", { name: "Cart", exact: true })).toBeVisible();
  expect(await accessibilityProblems(page)).toEqual([]);
  expect(await waitForEmail(email, "Total paid: $64.86 CAD")).toContain("3 x Henna paste");

  const stranger = await browser.newPage();
  await stranger.goto(page.url());
  await expect(stranger.getByRole("heading", { level: 1 })).toHaveText("We can’t show this order here");
  await expect(stranger.locator("main")).not.toContainText("Sample Street");
  await stranger.close();
});

test("leaving the payment page charges nothing and keeps the cart", async ({ page }) => {
  await addProduct(page, "henna-paste");
  await page.goto("/checkout");
  await page.getByLabel("Email").fill("sara@example.com");
  await fillAddress(page);
  await page.getByRole("radio", { name: /express/ }).check();
  await toPayment(page);
  await expect(paymentPage(page)).toBeVisible();

  // The browser's own Back button.
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Checkout");
  await fillAddress(page);
  await expect(page.getByRole("radio", { name: /standard/ })).toBeVisible();
  await page.getByLabel("Email").fill("sara@example.com");
  await toPayment(page);
  await expect(paymentPage(page)).toBeVisible();

  await page.getByRole("link", { name: "Cancel" }).click();
  await expect(page).toHaveURL("/checkout?cancelled");
  await expect(page.getByText("Nothing was charged")).toBeVisible();
  await expect(page.getByRole("link", { name: "Cart, 1 item" })).toBeVisible();
});

test("a customer pays with a saved address and finds the order in their account", async ({ page, browser }) => {
  const email = await createAccount(page);
  await page.goto("/account/addresses/new");
  await signIn(page, email);
  await fillAddress(page);
  await page.getByRole("button", { name: "Save address" }).click();
  await expect(page).toHaveURL("/account/addresses");
  await page.getByRole("link", { name: "Orders" }).click();
  await expect(page.getByText("You haven’t ordered anything yet.")).toBeVisible();

  await addProduct(page, "henna-paste");
  await page.goto("/checkout");
  await expect(page.locator("main").getByText(email)).toBeVisible();
  await expect(page.getByLabel("Street address")).toHaveValue("1 Sample Street");
  await page.getByLabel("Saved addresses").selectOption("A different address");
  await expect(page.getByLabel("Street address")).toHaveValue("");
  await page.getByLabel("Saved addresses").selectOption({ index: 0 });
  await toPayment(page);
  await page.getByRole("button", { name: "Pay" }).click();
  await expectOrder(page);

  await page.goto("/account/orders");
  expect(await accessibilityProblems(page)).toEqual([]);
  await page.getByRole("link", { name: /^Order \d+$/ }).click();
  await expect(page.getByText(/^Order received, /)).toBeVisible();
  await expect(row(page, "Paid")).toHaveText("$24.86 CAD");
  expect(await accessibilityProblems(page)).toEqual([]);
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  const address = page.url();
  const context = await browser.newContext({ baseURL: new URL(address).origin });
  const other = await context.newPage();
  await other.goto(address);
  await expect(other).toHaveURL(/\/sign-in\?next=/);
  await signIn(other, await createAccount(other));
  await expect(other).toHaveURL("/account");
  await other.goto(address);
  await expect(other.getByRole("heading", { level: 1 })).toHaveText("We can’t find that page");
  await context.close();
});

test("altered requests cannot change what is charged", async ({ page }) => {
  await addProduct(page, "henna-paste");
  await page.goto("/checkout");
  await page.getByLabel("Email").fill("sara@example.com");
  await fillAddress(page);
  await page.locator('input[name="seenCents"]').evaluate((input: HTMLInputElement) => (input.value = "1"));
  await toPayment(page);
  await expect(page.getByText("The price of your order has changed.")).toBeVisible();

  await page.goto("/checkout");
  await page.getByLabel("Email").fill("sara@example.com");
  await fillAddress(page);
  await page.getByRole("radio", { name: /standard/ }).evaluate((input: HTMLInputElement) => (input.value = "free"));
  await toPayment(page);
  await expect(page.getByText("Choose a delivery method for this province or territory.")).toBeVisible();

  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("an empty cart cannot reach checkout, and outsiders cannot report payments or run jobs", async ({ page }) => {
  await page.goto("/checkout");
  await expect(page).toHaveURL("/cart");
  const event = { id: "evt_1", type: "checkout.session.completed", data: { object: { id: "cs_test_1" } } };
  expect((await page.request.post("/api/webhooks/stripe", { data: event })).status()).toBe(400);
  expect((await page.request.get("/api/cron/clean-up")).status()).toBe(404);
});
