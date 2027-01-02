import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { browserTestOutbox, findToken, readEmails } from "../support/outbox";
import { expect } from "./visitor";

/** Steps that several tests repeat, done the way a customer does them. */

export async function addProduct(page: Page, slug: string, quantity = "1") {
  await page.goto(`/products/${slug}`);
  await page.getByLabel("Quantity").selectOption(quantity);
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByText("Added to your cart.")).toBeVisible();
}

/** The amount beside a label in an order summary. */
export const row = (page: Page, label: string) => page.locator("dl > div").filter({ hasText: label }).locator("dd");

export const password = "sample password";

export async function waitForEmail(to: string, text: string): Promise<string> {
  let found: string | undefined;
  await expect
    .poll(async () => (found = (await readEmails(browserTestOutbox, to)).findLast((email) => email.includes(text))))
    .toBeTruthy();
  return found ?? "";
}

export async function signIn(page: Page, email: string, withPassword = password) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(withPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function fillAddress(page: Page, province = "ON") {
  await page.getByLabel("Full name").fill("Sara Sample");
  await page.getByLabel("Street address").fill("1 Sample Street");
  await page.getByLabel("City or town").fill("Ottawa");
  await page.getByLabel("Province or territory").selectOption(province);
  await page.getByLabel("Postal code").fill("K1A 0B1");
}

/** Creates an account the way a customer does, ending on the sign-in page. */
export async function createAccount(page: Page): Promise<string> {
  const email = `${randomUUID()}@example.com`;
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Sara Sample");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Check your inbox.")).toBeVisible();
  const token = findToken(await waitForEmail(email, "Confirm your email address"));
  await page.goto(`/confirm-email?token=${encodeURIComponent(token)}`);
  await page.getByRole("button", { name: "Confirm my email" }).click();
  await expect(page.getByText("Your email is confirmed.")).toBeVisible();
  return email;
}
