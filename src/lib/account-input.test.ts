import { describe, expect, test } from "vitest";
import { addressInput, signUpInput } from "./account-input";

const person = { name: " Sara ", email: " Sara@Example.COM ", password: "long enough" };
const address = { fullName: "Sara", line1: "1 Main St", line2: "", city: "Ottawa", region: "ON", postalCode: "k1a0b1", phone: "" };

test("sign-up tidies the name and email but never the password", () => {
  expect(signUpInput.parse({ ...person, password: " spaces kept " })).toEqual({
    name: "Sara",
    email: "sara@example.com",
    password: " spaces kept ",
  });
});

test("sign-up drops anything it did not ask for, such as a role", () => {
  expect(signUpInput.parse({ ...person, role: "ADMIN" })).not.toHaveProperty("role");
});

test.each([{ name: " " }, { email: "sara" }, { password: "too short" }, { password: "x".repeat(129) }])(
  "sign-up refuses %j",
  (change) => expect(signUpInput.safeParse({ ...person, ...change }).success).toBe(false),
);

describe("addresses", () => {
  test("postal codes get their usual form and empty details become null", () => {
    expect(addressInput.parse(address)).toMatchObject({ postalCode: "K1A 0B1", line2: null, phone: null });
    expect(addressInput.parse({ ...address, postalCode: "H2X-1Y4" }).postalCode).toBe("H2X 1Y4");
  });

  test.each([{ postalCode: "90210" }, { postalCode: "D1A 0B1" }, { region: "NY" }, { city: "" }, { phone: "call me" }, { phone: "123" }])(
    "refuses %j",
    (change) => expect(addressInput.safeParse({ ...address, ...change }).success).toBe(false),
  );

  test.each(["613-555-0100", "+1 (613) 555-0100"])("accepts the phone number %s", (phone) => {
    expect(addressInput.parse({ ...address, phone }).phone).toBe(phone);
  });
});
