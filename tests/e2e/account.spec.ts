import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { browserTestOutbox, findToken, readEmails } from "../support/outbox";
import { accessibilityProblems } from "./accessibility";
import { expect, replay, test } from "./visitor";

const password = "sample password";

async function waitForEmail(to: string, text: string): Promise<string> {
  let found: string | undefined;
  await expect
    .poll(async () => (found = (await readEmails(browserTestOutbox, to)).findLast((email) => email.includes(text))))
    .toBeTruthy();
  return found ?? "";
}

async function signIn(page: Page, email: string, withPassword = password) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(withPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Creates an account the way a customer does, ending on the sign-in page. */
async function createAccount(page: Page): Promise<string> {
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

test("a guest creates an account, keeps their cart, and signs out", async ({ page, context }) => {
  await page.goto("/products/henna-paste");
  await page.getByLabel("Quantity").selectOption("2");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByText("Added to your cart.")).toBeVisible();

  const email = await createAccount(page);
  await signIn(page, email);
  await expect(page).toHaveURL("/account");
  await expect(page.getByRole("link", { name: "Cart, 2 items" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();

  const cookies = await context.cookies();
  expect(cookies.map(({ name }) => name)).not.toContain("kanz_cart");
  expect(cookies.find(({ name }) => name.includes("session_token"))).toMatchObject({
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
  });

  await page.goto("/sign-in");
  await expect(page).toHaveURL("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: "Cart", exact: true })).toBeVisible();
  await page.goto("/account");
  await expect(page).toHaveURL("/sign-in?next=%2Faccount");
});

test("account pages need a sign-in, which returns to the page asked for", async ({ page }) => {
  const email = await createAccount(page);
  for (const path of ["/account", "/account/addresses", "/account/addresses/new", "/account/addresses/any"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in\?next=/);
  }
  await page.goto("/account/addresses/new");
  await signIn(page, email, "wrong password");
  await expect(page.getByText("don’t match an account")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue(email);
  await signIn(page, email);
  await expect(page).toHaveURL("/account/addresses/new");
});

test("a customer saves, edits and removes addresses", async ({ page }) => {
  const email = await createAccount(page);
  await page.goto("/account/addresses/new");
  await signIn(page, email);
  await page.getByLabel("Full name").fill("Sara Sample");
  await page.getByLabel("Street address").fill("1 Sample Street");
  await page.getByLabel("City or town").fill("Ottawa");
  await page.getByLabel("Province or territory").selectOption("ON");
  await page.getByLabel("Postal code").fill("90210");
  await page.getByRole("button", { name: "Save address" }).click();
  await expect(page.getByText("Enter a Canadian postal code like K1A 0B1.")).toBeVisible();
  await expect(page.getByLabel("Postal code")).toBeFocused();
  await expect(page.getByLabel("City or town")).toHaveValue("Ottawa");
  await expect(page.getByLabel("Province or territory")).toHaveValue("ON");
  expect(await accessibilityProblems(page)).toEqual([]);

  await page.getByLabel("Postal code").fill("k1a0b1");
  await page.getByRole("button", { name: "Save address" }).click();
  await expect(page).toHaveURL("/account/addresses");
  await expect(page.getByText("K1A 0B1")).toBeVisible();
  await expect(page.getByText("Default address")).toBeVisible();
  expect(await accessibilityProblems(page)).toEqual([]);

  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("City or town").fill("Gatineau");
  await page.getByLabel("Province or territory").selectOption("QC");
  await page.getByRole("button", { name: "Save address" }).click();
  await expect(page.getByText("Gatineau, Quebec")).toBeVisible();

  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("You haven’t saved an address yet.")).toBeVisible();
  await expect(page.locator("*:focus")).toContainText("Address removed.");
});

test("a customer changes their name and password and stays signed in", async ({ page }) => {
  const email = await createAccount(page);
  await signIn(page, email);
  await page.getByLabel("Name", { exact: true }).fill("Sara Changed");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByText("Your name is saved.")).toBeVisible();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Sara Changed");

  await page.getByLabel("Current password", { exact: true }).fill("not my password");
  await page.getByLabel("New password", { exact: true }).fill("second password");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("This isn’t your current password.")).toBeVisible();
  expect(await accessibilityProblems(page)).toEqual([]);
  await page.getByLabel("Current password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Your password is changed")).toBeVisible();
  await expect(page.getByLabel("New password", { exact: true })).toHaveValue("");

  await page.reload();
  await expect(page).toHaveURL("/account");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Sara Changed");
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("a forgotten password can be replaced once per link", async ({ page }) => {
  const email = await createAccount(page);
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText("If that email has an account")).toBeVisible();

  const link = `/reset-password?token=${findToken(await waitForEmail(email, "Choose a new password"))}`;
  await page.goto(link);
  await page.getByLabel("New password", { exact: true }).fill("short");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Use at least 10 characters.")).toBeVisible();
  await page.getByLabel("New password", { exact: true }).fill("second password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Your password is changed.")).toBeVisible();
  await signIn(page, email, "second password");
  await expect(page).toHaveURL("/account");

  await page.goto(link);
  await page.getByLabel("New password", { exact: true }).fill("third password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("This link has expired or was already used.")).toBeVisible();
});

test("guessing passwords is stopped, even when the last guess is right", async ({ page }) => {
  const email = await createAccount(page);
  const firstGuess = page.waitForRequest((request) => request.method() === "POST");
  await signIn(page, email, "wrong password");
  await expect(page.getByText("don’t match an account")).toBeVisible();

  for (const reply of await replay(page, await firstGuess, 19)) expect(reply).toContain("don’t match an account");
  await signIn(page, email);
  await expect(page.getByText("Too many attempts.")).toBeVisible();
});

test("a crafted sign-in link cannot send people to another site", async ({ page }) => {
  const email = await createAccount(page);
  await page.goto("/sign-in?next=//example.org/fake");
  await signIn(page, email);
  await expect(page).toHaveURL("/account");
});

test("Better Auth's own addresses are not published", async ({ request }) => {
  expect((await request.get("/api/auth/get-session")).status()).toBe(404);
  expect((await request.post("/api/auth/sign-up/email", { data: {} })).status()).toBe(404);
});

test("signing in works without scripts, and the password never enters the address", async ({ page, browser }) => {
  const email = await createAccount(page);
  const context = await browser.newContext({ javaScriptEnabled: false });
  const plainPage = await context.newPage();
  const addresses: string[] = [];
  plainPage.on("request", (request) => addresses.push(request.url()));
  await plainPage.goto(new URL("/sign-in", page.url()).href);
  await signIn(plainPage, email, "wrong password");
  await expect(plainPage.getByText("don’t match an account")).toBeVisible();
  await signIn(plainPage, email);
  await expect(plainPage.getByRole("heading", { name: "Your details" })).toBeVisible();
  expect(addresses.join()).not.toContain("password");
  await context.close();
});
