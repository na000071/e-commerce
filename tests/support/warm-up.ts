import { chromium, type FullConfig } from "@playwright/test";

/**
 * Opens each kind of page once before the tests. A server loads a page's code on its first visit,
 * which could make the first tests wait longer than a shopper ever would.
 */
export default async function warmUp(config: FullConfig) {
  const { baseURL, channel } = config.projects[0]?.use ?? {};
  const browser = await chromium.launch({ channel });
  const page = await browser.newPage({ baseURL });
  // With something in the cart, so the cart and checkout load in full.
  await page.goto("/products/black-soap");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByText("Added to your cart.").waitFor();

  const paths = [
    "/",
    "/shop",
    "/categories/body-care",
    "/cart",
    "/checkout",
    "/checkout/cancelled",
    "/checkout/complete",
    "/checkout/status",
    "/about",
    "/sign-in",
    "/sign-up",
    "/forgot-password",
    "/reset-password?token=sample",
    "/confirm-email?token=sample",
    "/account",
    "/account/orders",
    "/account/orders/1",
    "/account/addresses",
    "/account/addresses/new",
    "/account/addresses/any",
    "/admin",
    "/images/any",
  ];
  for (const path of paths) await page.request.get(path);
  await page.request.post("/api/webhooks/stripe");
  await browser.close();
}
