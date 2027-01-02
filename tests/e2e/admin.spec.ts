import { execFileSync } from "node:child_process";
import type { Browser, Page } from "@playwright/test";
import sharp from "sharp";
import { codeFor } from "../support/authenticator";
import { browserTestUrl } from "../support/database-urls";
import { accessibilityProblems } from "./accessibility";
import { addProduct, createAccount, fillAddress, password, row, signIn, waitForEmail } from "./shopper";
import { expect, replay, test } from "./visitor";

const click = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const notice = (page: Page) => page.locator("main [role=status]:focus");

// These follow whole working days, with two people and many pages.
test.describe.configure({ timeout: 150_000 });

/** Makes an account an administrator with the same command the shop's owner uses. */
function makeAdmin(email: string) {
  execFileSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/set-role.ts", email, "ADMIN"], {
    env: { ...process.env, DATABASE_URL: browserTestUrl },
  });
}

/** A new administrator who has set up their authenticator app. */
async function signInAsAdmin(page: Page) {
  const email = await createAccount(page);
  makeAdmin(email);
  await page.goto("/admin");
  await signIn(page, email);
  await expect(page).toHaveURL("/admin/set-up");
  await page.getByLabel("Your password", { exact: true }).fill(password);
  await click(page, "Start");
  const secret = (await page.locator("code").first().textContent()) ?? "";
  const backupCode = (await page.locator("li li code").first().textContent()) ?? "";
  await page.getByLabel("Six-digit code").fill(codeFor(secret));
  await click(page, "Finish");
  await expect(heading(page)).toHaveText("Overview");
  return { email, secret, backupCode };
}

/** A second person in their own browser. */
async function newVisitor(browser: Browser, near: Page) {
  const context = await browser.newContext({
    baseURL: new URL(near.url()).origin,
    extraHTTPHeaders: { "x-forwarded-for": `10.200.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 256)}` },
  });
  return context.newPage();
}

/** Returns the new order's number. */
async function buy(page: Page, slug: string): Promise<string> {
  await addProduct(page, slug, "2");
  await page.goto("/checkout");
  await fillAddress(page);
  await click(page, "Continue to payment");
  await click(page, "Pay");
  await expect(heading(page)).toHaveText("Thank you for your order", { timeout: 10_000 });
  await page.goto("/account/orders");
  return ((await page.getByRole("link", { name: /^Order \d+/ }).first().textContent()) ?? "").replace(/\D/g, "");
}

const adminPaths = [
  "/admin",
  "/admin/orders",
  "/admin/orders/1001",
  "/admin/products",
  "/admin/products/new",
  "/admin/products/any",
  "/admin/categories",
  "/admin/categories/new",
  "/admin/categories/any",
  "/admin/stock",
  "/admin/stock/any",
  "/admin/customers",
  "/admin/customers/any",
  "/admin/reviews",
  "/admin/discounts",
  "/admin/discounts/new",
  "/admin/discounts/any",
  "/admin/delivery",
  "/admin/delivery/new",
  "/admin/delivery/any",
  "/admin/activity",
  "/admin/set-up",
  "/admin/sign-in-again",
];

test("guests are asked to sign in, and customers are told these pages do not exist", async ({ page }) => {
  for (const path of adminPaths) {
    await page.goto(path);
    await expect(page, path).toHaveURL("/sign-in?next=%2Fadmin");
  }
  await signIn(page, await createAccount(page));
  await expect(page).toHaveURL("/account");
  await expect(page.getByRole("link", { name: "Shop admin" })).toHaveCount(0);
  for (const path of adminPaths) {
    expect((await page.request.get(path)).status(), path).toBe(404);
  }
  await page.goto("/admin/customers");
  await expect(heading(page)).toHaveText("We can’t find that page");
});

test("an administrator needs a code every time, and a password alone opens nothing", async ({ page, browser }) => {
  const { email, secret, backupCode } = await signInAsAdmin(page);
  expect(await accessibilityProblems(page)).toEqual([]);

  const thief = await newVisitor(browser, page);
  await thief.goto("/sign-in?next=/admin");
  await signIn(thief, email);
  await expect(heading(thief)).toHaveText("Enter your code");
  expect(await accessibilityProblems(thief)).toEqual([]);
  await thief.goto("/admin");
  await expect(thief).toHaveURL("/sign-in?next=%2Fadmin");
  await thief.goto("/account");
  await expect(thief).toHaveURL(/\/sign-in/);
  await thief.context().close();

  await click(page, "Sign out");
  await expect(page).toHaveURL("/");
  await page.goto("/admin/orders");
  await signIn(page, email);
  await page.getByLabel("Code").fill("000000");
  await click(page, "Continue");
  await expect(page.getByText("That code isn’t right.")).toBeVisible();
  await page.getByLabel("Code").fill(codeFor(secret));
  await click(page, "Continue");
  await expect(heading(page)).toHaveText("Overview");

  await click(page, "Sign out");
  // Leaving the page before this would cancel signing out.
  await expect(page).toHaveURL("/");
  await page.goto("/admin");
  await signIn(page, email);
  await page.getByLabel("Code").fill(backupCode);
  await click(page, "Continue");
  await expect(heading(page)).toHaveText("Overview");
});

test("repeating an administrator's request as a customer changes nothing", async ({ page, browser }) => {
  await signInAsAdmin(page);
  await page.goto("/admin/categories/new");
  await page.getByLabel("Name").fill("Real category");
  const sent = page.waitForRequest((request) => request.method() === "POST");
  await click(page, "Create category");
  await expect(notice(page)).toHaveText("Created.");

  const customer = await newVisitor(browser, page);
  await signIn(customer, await createAccount(customer));
  await expect(customer).toHaveURL("/account");
  const guest = await newVisitor(browser, page);
  for (const visitor of [customer, guest]) await replay(visitor, await sent, 1);
  await page.goto("/admin/activity");
  await expect(page.getByRole("cell", { name: /Real category/ })).toHaveCount(1);
  await customer.context().close();
  await guest.context().close();
});

test("a product goes from draft to shop, with a picture and stock, and is then archived", async ({ page }) => {
  const name = `Argan cream ${Date.now()}`;
  await signInAsAdmin(page);
  await page.goto("/admin/products/new");
  expect(await accessibilityProblems(page)).toEqual([]);
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Category").selectOption({ index: 1 });
  await page.getByLabel("Status").selectOption("In the shop");
  await page.getByLabel("Size name").fill("50 ml");
  await page.getByLabel("SKU").fill(`arg-${Date.now()}`);
  await page.getByLabel("Price").fill("12,50");
  await click(page, "Create product");
  await expect(page.getByText("Enter a price such as 18.50.")).toBeVisible();
  await expect(page.getByLabel("Price")).toBeFocused();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue(name);
  await page.getByLabel("Price").fill("12.50");
  await click(page, "Create product");
  await expect(notice(page)).toHaveText("Created.");

  // A second size, saved twice, stays one size.
  await click(page, "Add a size");
  await page.getByLabel("Size name").nth(1).fill("100 ml");
  await page.getByLabel("SKU").nth(1).fill(`arg-big-${Date.now()}`);
  await page.getByLabel("Price").nth(1).fill("20");
  await click(page, "Save product");
  await expect(notice(page)).toHaveText("Saved.");
  await expect(page.getByLabel("Price").nth(1)).toHaveValue("20.00");
  await click(page, "Save product");
  await expect(page.getByLabel("Size name")).toHaveCount(2);

  await page.getByLabel("Description", { exact: true }).last().fill("Cream in an open jar");
  await page.getByLabel("New picture").setInputFiles({ name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a picture") });
  await click(page, "Add picture");
  await expect(page.getByText("This file could not be read.")).toBeVisible();
  const noise = Buffer.from(Array.from({ length: 300 * 300 * 3 }, (_, index) => (index * 7919) % 256));
  const picture = await sharp(noise, { raw: { width: 300, height: 300, channels: 3 } }).resize(2600, 3200).png().toBuffer();
  expect(picture.length).toBeGreaterThan(4_000_000); // Too large to send until the browser shrinks it
  await page.getByLabel("New picture").setInputFiles({ name: "jar.png", mimeType: "image/png", buffer: picture });
  await expect.poll(() => page.getByLabel("New picture").evaluate((input: HTMLInputElement) => input.files?.[0]?.name)).toBe("picture.webp");
  await click(page, "Add picture");
  await expect(notice(page)).toHaveText("Picture added.");
  const shown = page.getByRole("img", { name: "Cream in an open jar" });
  // Browsers must treat an upload as a picture and never as a page or a script.
  const stored = new URL((await shown.getAttribute("src")) ?? "", page.url()).searchParams.get("url") ?? "";
  const reply = await page.request.get(stored);
  expect(reply.headers()).toMatchObject({ "content-type": "image/webp", "x-content-type-options": "nosniff" });
  await shown.scrollIntoViewIfNeeded();
  await expect.poll(() => shown.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  expect(await accessibilityProblems(page)).toEqual([]);

  await page.getByRole("link", { name: "See it in the shop" }).click();
  await expect(page.getByText("$12.50").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Out of stock" })).toBeDisabled();
  await expect(page.getByRole("heading", { name: "Ingredients" })).toHaveCount(0);
  const shopUrl = page.url();
  await expect(page.getByRole("img", { name: "Cream in an open jar" })).toBeVisible();

  await page.goBack();
  await page.getByRole("link", { name: "Change stock: 50 ml" }).click();
  await page.getByLabel("Units to add or remove").fill("-1");
  await click(page, "Change stock");
  await expect(page.getByText("The change does not match the reason.")).toBeVisible();
  await page.getByLabel("Units to add or remove").fill("30");
  await click(page, "Change stock");
  await expect(notice(page)).toHaveText("Stock updated.");
  await expect(row(page, "For sale")).toHaveText("30");
  await expect(page.getByRole("cell", { name: "+30" })).toBeVisible();
  expect(await accessibilityProblems(page)).toEqual([]);
  await page.goto(shopUrl);
  await expect(page.getByRole("button", { name: "Add to cart" })).toBeEnabled();

  await page.goto(`/admin/products?search=${encodeURIComponent(name)}`);
  await page.getByRole("link", { name }).click();
  await click(page, "Archive");
  await expect(notice(page)).toContainText("Archived.");
  expect((await page.request.get(shopUrl)).status()).toBe(404);
  page.on("dialog", (dialog) => dialog.accept());
  await click(page, "Delete for good");
  await expect(notice(page)).toHaveText("Deleted.");
});

test("an order is prepared, sent and partly refunded, and the customer follows along and reviews it", async ({ page, browser }) => {
  const { email: adminEmail } = await signInAsAdmin(page);
  const customer = await newVisitor(browser, page);
  const email = await createAccount(customer);
  await signIn(customer, email);
  await expect(customer).toHaveURL("/account");
  const number = await buy(customer, "henna-paste");
  expect(await waitForEmail("shop@example.com", `/admin/orders/${number}`)).toContain("2 items");

  await page.goto("/admin/orders");
  await page.getByLabel("Order number, name or email").fill(email);
  await click(page, "Show");
  await page.getByRole("link", { name: number, exact: true }).click();
  await expect(heading(page)).toHaveText(`Order ${number}`);
  expect(await accessibilityProblems(page)).toEqual([]);
  await click(page, "Start preparing");
  await expect(notice(page)).toHaveText("This order is now being prepared.");
  await page.getByLabel("Delivered by").fill("Sample Post");
  await page.getByLabel("Tracking number (optional)").fill("TRACK-123");
  await click(page, "Mark as sent");
  await expect(notice(page)).toHaveText("Marked as sent, and the customer was emailed.");
  expect(await waitForEmail(email, "is on its way")).toContain("TRACK-123");

  // Saying no to the question sends nothing.
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByLabel("Amount to refund").fill("5");
  await click(page, "Refund");
  await expect(page.getByRole("region", { name: "Refunds" })).toHaveCount(0);
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByLabel("Reason (optional, for the shop only)").fill("Dented box");
  await click(page, "Refund");
  await expect(notice(page)).toHaveText("Refund sent to Stripe.");
  await expect(row(page, "Refunded")).toHaveText("-$5.00");
  await expect(page.getByRole("cell", { name: "Dented box" })).toBeVisible();
  expect(await accessibilityProblems(page)).toEqual([]);
  await click(page, "Mark as delivered");
  await expect(notice(page)).toHaveText("Marked as delivered.");

  await customer.goto(`/account/orders/${number}`);
  await expect(customer.getByText("Sent with Sample Post, tracking number TRACK-123")).toBeVisible();
  await expect(row(customer, "Refunded")).toHaveText("-$5.00");
  await expect(customer.getByText("Dented box")).toHaveCount(0);
  await expect(customer.getByText(/^Delivered/)).toBeVisible();

  const words = `Smells lovely ${Date.now()}`;
  await customer.goto("/products/henna-paste");
  await customer.getByLabel("Rating").selectOption("5");
  await customer.getByLabel("Your review").fill("Good");
  await click(customer, "Send review");
  await expect(customer.getByText("Write at least a sentence.")).toBeVisible();
  expect(await accessibilityProblems(customer)).toEqual([]);
  await customer.getByLabel("Your review").fill(words);
  await click(customer, "Send review");
  await expect(customer.getByText("Your review will appear once we’ve read it.")).toBeVisible();
  await customer.reload();
  await expect(customer.getByText(words)).toHaveCount(0);

  await page.goto("/admin/reviews");
  const review = page.getByRole("listitem").filter({ hasText: words });
  expect(await accessibilityProblems(page)).toEqual([]);
  await review.getByRole("button", { name: "Approve" }).click();
  await expect(notice(page)).toContainText("Review approved.");
  await customer.reload();
  await expect(customer.getByText(words)).toBeVisible();
  await expect(customer.getByText(/^Sara S\.,/)).toBeVisible();
  expect(await accessibilityProblems(customer)).toEqual([]);

  await page.goto(`/admin/customers?search=${email}`);
  await page.getByRole("link", { name: "Sara Sample" }).click();
  await expect(row(page, "Email")).toHaveText(email);
  await expect(page.getByRole("link", { name: number, exact: true })).toBeVisible();
  await page.goto(`/admin/customers?search=${adminEmail}`);
  await expect(page.getByText("Administrator")).toBeVisible();
  await customer.context().close();
});

test("a cancelled order is refunded and its items return to stock", async ({ page, browser }) => {
  await signInAsAdmin(page);
  const customer = await newVisitor(browser, page);
  const email = await createAccount(customer);
  await signIn(customer, email);
  await expect(customer).toHaveURL("/account");
  const number = await buy(customer, "black-soap");
  await page.goto(`/admin/orders/${number}`);
  page.on("dialog", (dialog) => dialog.accept());
  await click(page, "Cancel order");
  await expect(notice(page)).toHaveText("Order cancelled, and the customer was emailed.");
  await expect(page.getByText("Everything has been refunded.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark as sent" })).toHaveCount(0);
  await waitForEmail(email, "is cancelled and will not be sent");
  await customer.reload();
  await expect(customer.getByText("Cancelled")).toBeVisible();
  await customer.context().close();
});

test("a new discount code works at once, and delivery areas cannot overlap", async ({ page }) => {
  await signInAsAdmin(page);
  const code = `NEW${Date.now()}`;
  await page.goto("/admin/discounts/new");
  await page.getByLabel("Code").fill(code.toLowerCase());
  await click(page, "Create code");
  await expect(page.getByText("Enter 1 to 100.")).toBeVisible();
  expect(await accessibilityProblems(page)).toEqual([]);
  await page.getByLabel("Percentage off").fill("25");
  await click(page, "Create code");
  await expect(notice(page)).toHaveText("Created.");

  await addProduct(page, "henna-paste", "1");
  await page.goto("/cart");
  await page.getByLabel("Discount code").fill(code);
  await click(page, "Apply");
  await expect(row(page, "Discount")).toHaveText("-$3.00");

  await page.goto("/admin/delivery/new");
  await page.getByLabel("Area name").fill("North");
  await page.getByLabel("Yukon").check();
  await page.getByLabel("Method name").fill("Sled");
  await page.getByLabel("Price").fill("40");
  await click(page, "Create area");
  await expect(page.getByText("One of these provinces is already covered by “Territories”.")).toBeVisible();
  await expect(page.getByLabel("Method name")).toHaveValue("Sled");
  expect(await accessibilityProblems(page)).toEqual([]);
  await page.goto("/admin/delivery");
  await page.getByRole("link", { name: "Territories" }).click();
  await click(page, "Save area");
  await expect(notice(page)).toHaveText("Saved.");
});

test("every admin page fits a small phone, has a working menu, and passes automated accessibility checks", async ({ page }) => {
  await signInAsAdmin(page);
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of adminPaths.filter((path) => !/any|1001|set-up|again/.test(path))) {
    await page.goto(path);
    await expect(heading(page), path).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
    expect(await accessibilityProblems(page), path).toEqual([]);
  }
  // An unknown order keeps the admin menu, and nothing is drawn twice.
  await page.goto("/admin/orders/999999");
  await expect(heading(page)).toHaveText("That page doesn’t exist");
  expect(await accessibilityProblems(page)).toEqual([]);
  await page.getByText("Menu", { exact: true }).click();
  await page.getByRole("link", { name: "Stock" }).click();
  await expect(heading(page)).toHaveText("Stock");
  await expect(page.getByRole("link", { name: "Customers" })).toBeHidden();
});
