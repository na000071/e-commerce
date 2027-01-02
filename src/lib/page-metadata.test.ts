import { expect, test } from "vitest";
import { pageMetadata, shorten } from "./page-metadata";

test("long descriptions end at a whole word", () => {
  expect(shorten("  Soap\n\nfor the   bath. ")).toBe("Soap for the bath.");
  const short = shorten("savon ".repeat(60));
  expect(short.length).toBeLessThanOrEqual(161);
  expect(short).toMatch(/ savon…$/);
});

test("an empty description falls back to the shop's own", () => {
  expect(pageMetadata({ title: "Shop", description: "", path: "/shop" }).description).toBeTruthy();
});

test("a page without its own title keeps the default one", () => {
  expect(pageMetadata({ path: "/" })).not.toHaveProperty("title");
});
