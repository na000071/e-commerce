import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import StoreError from "./error";

test("the error page hides technical details and lets the visitor try again", () => {
  const retry = vi.fn();
  render(<StoreError error={new Error("secret database detail")} retry={retry} />);
  expect(document.body.textContent).not.toContain("secret");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledOnce();
});
