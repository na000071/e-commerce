import type { Page } from "@playwright/test";
import { expect, test } from "./visitor";

const canonical = async (page: Page) =>
  new URL((await page.locator('link[rel="canonical"]').getAttribute("href")) ?? "", "http://missing");
const meta = (page: Page, name: string) => page.locator(`meta[property="${name}"], meta[name="${name}"]`).getAttribute("content");

test("each page has one preferred address, and filters point back to the full list", async ({ page }) => {
  for (const [path, expected] of [
    ["/", "/"],
    ["/shop", "/shop"],
    ["/shop?page=2", "/shop?page=2"],
    ["/shop?q=soap&sort=price-asc", "/shop"],
    ["/shop?stock=in&page=2", "/shop"],
    ["/categories/body-care?max=20", "/categories/body-care"],
    ["/products/black-soap?from=mail", "/products/black-soap"],
    ["/about", "/about"],
  ] as const) {
    await page.goto(path);
    const { pathname, search } = await canonical(page);
    expect(pathname + search, path).toBe(expected);
  }
});

test("shared links show a title, a description and a picture that loads", async ({ page, baseURL }) => {
  for (const [path, title] of [
    ["/", "Moroccan Kanz"],
    ["/shop", "Shop"],
    ["/products/black-soap", "Moroccan black soap"],
  ] as const) {
    await page.goto(path);
    expect(await meta(page, "og:title"), path).toBe(title);
    expect(await meta(page, "og:description"), path).toBeTruthy();
    const picture = (await meta(page, "og:image")) ?? "";
    expect(picture.startsWith(`${baseURL}/`), picture).toBe(true);
    expect((await page.request.get(picture)).headers()["content-type"]).toMatch(/^image\//);
  }
});

test("search engines can read each product's sizes, prices and stock", async ({ page }) => {
  await page.goto("/products/ghassoul-clay");
  const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? "");
  const [product, crumbs] = data["@graph"];
  expect(product).toMatchObject({ "@type": "Product", name: "Ghassoul clay" });
  expect(product.offers).toHaveLength(2);
  expect(product.offers[1]).toMatchObject({ priceCurrency: "CAD", availability: "https://schema.org/OutOfStock" });
  await expect(page.getByText(`$${product.offers[0].price}`).first()).toBeVisible();
  expect(crumbs.itemListElement).toHaveLength(3);
});

test("the sitemap lists every public page, and all of them open", async ({ page, baseURL }) => {
  const sitemap = await (await page.request.get("/sitemap.xml")).text();
  const addresses = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1] ?? "");
  expect(addresses).toContain(`${baseURL}/products/black-soap`);
  expect(addresses.filter((address) => address.includes("/products/"))).toHaveLength(12);
  expect(addresses.join()).not.toMatch(/admin|account|checkout|design-system/);
  for (const address of addresses) expect((await page.request.get(address)).status(), address).toBe(200);
});

test("nothing is listed in search engines while the preview notice is up", async ({ page }) => {
  const rules = await (await page.request.get("/robots.txt")).text();
  expect(rules).toContain("Disallow: /api/");
  expect(rules).not.toContain("Sitemap");
  for (const path of ["/", "/products/black-soap", "/cart", "/sign-in", "/admin", "/does-not-exist"]) {
    await page.goto(path);
    // Next.js adds a second tag to pages that do not exist.
    const robots = await page.locator('meta[name="robots"]').evaluateAll((tags) => tags.map((tag) => tag.getAttribute("content")));
    expect(robots[0], path).toBe("noindex, nofollow");
  }
});

test("a slow page shows a loading bar until it opens", async ({ page }) => {
  await page.goto("/");
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/about?_rsc=*", async (route) => {
    await held;
    await route.continue();
  });
  const bar = page.locator("[data-loading-bar]");
  await page.getByRole("contentinfo").getByRole("link", { name: "About us" }).click();
  await expect(bar).toBeVisible();
  release();
  await expect(page).toHaveURL("/about");
  await expect(bar).toHaveCount(0);
});
