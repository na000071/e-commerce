import { expect, test } from "vitest";
import { safePath } from "./safe-path";

test("pages of this site are allowed", () => {
  expect(safePath("/cart?province=ON")).toBe("/cart?province=ON");
  expect(safePath("/account/addresses")).toBe("/account/addresses");
});

test.each(["https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "javascript:alert(1)", "cart", "", undefined, ["/cart"]])(
  "%j goes to the account page instead",
  (value) => expect(safePath(value)).toBe("/account"),
);
