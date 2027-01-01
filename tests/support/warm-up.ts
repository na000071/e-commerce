import type { FullConfig } from "@playwright/test";

/**
 * Opens each kind of page once before the tests. A server loads a page's code on its first visit,
 * which could make the first tests wait longer than a shopper ever would.
 */
export default async function warmUp(config: FullConfig) {
  const paths = [
    "/",
    "/shop",
    "/categories/body-care",
    "/products/black-soap",
    "/cart",
    "/about",
    "/sign-in",
    "/sign-up",
    "/forgot-password",
    "/reset-password?token=sample",
    "/confirm-email?token=sample",
    "/account",
    "/account/addresses",
    "/account/addresses/new",
    "/account/addresses/any",
  ];
  for (const path of paths) await fetch(new URL(path, config.projects[0]?.use.baseURL));
}
