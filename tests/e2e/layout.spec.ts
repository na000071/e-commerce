import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function accessibilityProblems(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`);
}

const samplePages = [
  "/",
  "/shop",
  "/shop?q=no-such-product",
  "/categories/body-care",
  "/products/ghassoul-clay",
  "/about",
  "/design-system",
  "/does-not-exist",
];

for (const path of samplePages) {
  test(`${path} passes the WCAG A and AA scan and fits a 320px screen`, async ({ page }) => {
    await page.goto(path);
    expect(await accessibilityProblems(page)).toEqual([]);

    await page.setViewportSize({ width: 320, height: 640 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
}

test("every header and footer link opens a working page", async ({ page }) => {
  await page.goto("/");
  const hrefs = await page
    .locator("header a, footer a")
    .evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute("href")))]);
  expect(hrefs.length).toBeGreaterThanOrEqual(9);
  for (const href of hrefs) {
    expect((await page.request.get(href ?? "")).status(), `${href}`).toBe(200);
  }
});

test("the skip link moves keyboard focus to the main content", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", { name: "Skip to main content" });
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
});

test("desktop navigation marks the current page", async ({ page, isMobile }) => {
  test.skip(isMobile, "Desktop only");
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "About us" }).click();
  await expect(page).toHaveURL("/about");
  await expect(nav.getByRole("link", { name: "About us" })).toHaveAttribute("aria-current", "page");
});

test("mobile menu works by keyboard and closes after navigation", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Mobile only");
  await page.goto("/");
  const openButton = page.getByRole("button", { name: "Menu" });
  const menu = page.getByRole("dialog", { name: "Menu" });

  await openButton.press("Enter");
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("button", { name: "Close" })).toBeFocused();
  expect(await accessibilityProblems(page)).toEqual([]);

  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(openButton).toBeFocused();

  await openButton.click();
  await menu.getByRole("link", { name: "FAQ" }).click();
  await expect(page).toHaveURL("/faq");
  await expect(menu).toBeHidden();
});
