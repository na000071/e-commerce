import { accessibilityProblems } from "./accessibility";
import { addProduct } from "./shopper";
import { expect, test } from "./visitor";

// The same as choosing text twice as large in the browser's own settings.
test.use({ launchOptions: { args: ["--blink-settings=defaultFontSize=32"] }, viewport: { width: 390, height: 844 } });

test("a shopper with text at twice the size can use every step on a phone", async ({ page }) => {
  await addProduct(page, "black-soap");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe("32px");
  for (const path of ["/", "/shop", "/shop?q=zzz", "/products/ghassoul-clay", "/cart", "/checkout", "/sign-in", "/about"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(390);
    expect(await accessibilityProblems(page), path).toEqual([]);
  }
});
