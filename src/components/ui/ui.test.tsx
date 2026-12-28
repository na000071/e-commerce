import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { Button, ButtonLink } from "./button";
import { SelectField, TextField } from "./field";

test("Button does not submit forms unless asked to", () => {
  render(<Button>Save</Button>);
  expect(screen.getByRole("button", { name: "Save" }).getAttribute("type")).toBe("button");
});

test("ButtonLink is a real link", () => {
  render(<ButtonLink href="/shop">Shop</ButtonLink>);
  expect(screen.getByRole("link", { name: "Shop" }).getAttribute("href")).toBe("/shop");
});

test("TextField connects its label, hint and error to the input", () => {
  render(<TextField label="Email" hint="We reply here" error="Enter an email" />);
  const input = screen.getByLabelText("Email");
  const describedBy = input.getAttribute("aria-describedby")?.split(" ") ?? [];
  expect(describedBy.map((id) => document.getElementById(id)?.textContent)).toEqual([
    "We reply here",
    "Enter an email",
  ]);
  expect(input.getAttribute("aria-invalid")).toBe("true");
});

test("a valid field is not marked invalid or described by missing text", () => {
  render(
    <SelectField label="Sort by">
      <option>Newest</option>
    </SelectField>,
  );
  const select = screen.getByLabelText("Sort by");
  expect(select.hasAttribute("aria-invalid")).toBe(false);
  expect(select.hasAttribute("aria-describedby")).toBe(false);
});
