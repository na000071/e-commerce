import { expect, test, vi } from "vitest";

const content = vi.hoisted(() => ({ isOpenToSearch: false }));
vi.mock("@/content/site", () => content);
vi.mock("@/env", () => ({ env: { SITE_URL: "https://shop.example" } }));

test("the sitemap is announced only once the site is open to search engines", async () => {
  const { default: robots } = await import("./robots");
  expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/api/" } });
  content.isOpenToSearch = true;
  expect(robots()).toMatchObject({ sitemap: "https://shop.example/sitemap.xml" });
});
