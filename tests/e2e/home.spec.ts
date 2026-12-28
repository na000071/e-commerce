import { expect, test } from "@playwright/test";

test("homepage loads with its title, language and styles", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Moroccan Kanz");
  await expect(page.locator("html")).toHaveAttribute("lang", "en-CA");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The Moroccan hammam, brought home");
  // Brand ivory and the heading font: these fail if the stylesheet or fonts are missing.
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(247, 243, 235)");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-family", /Marcellus/);
  expect(
    await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].some((f) => /^"?Marcellus"?$/.test(f.family) && f.status === "loaded");
    }),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("unknown pages return a 404", async ({ page }) => {
  const response = await page.goto("/does-not-exist");
  expect(response?.status()).toBe(404);
});
