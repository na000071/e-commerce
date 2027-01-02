// @vitest-environment node
import { beforeEach, expect, test, vi } from "vitest";

const env = vi.hoisted((): Record<string, string | undefined> => ({}));
vi.mock("@/env", () => ({ env }));

const fetchMock = vi.fn<typeof fetch>();
const sent = () => fetchMock.mock.calls.map(([, request]) => String(request?.body));

async function load(dsn: string) {
  vi.resetModules();
  env.SENTRY_DSN = dsn;
  return import("./report-error");
}

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async () => Response.json({}));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

test("errors are always logged, and sent only when an address is set", async () => {
  const { reportError } = await load("");
  const error = new Error("Lost connection");
  reportError("Could not count cart items", error);
  expect(console.error).toHaveBeenCalledWith("Could not count cart items", error);
  expect(fetchMock).not.toHaveBeenCalled();
});

test("a report says what failed and where, without the details in the error's message", async () => {
  const { sendErrorReport } = await load("https://key@errors.example/1");
  const error = Object.assign(new Error("No row for sara@example.com\n  1 Sample Street"), { code: "P2025" });
  await sendErrorReport("Could not send the confirmation", error, "/checkout");
  const [report] = sent();
  expect(report).toContain("Could not send the confirmation");
  expect(report).toContain("Error P2025");
  expect(report).toContain("report-error.test.ts");
  expect(report).toContain("/checkout");
  expect(report).not.toMatch(/sara|Sample Street/);
});

test("the same problem is sent once a minute, and different ones are all sent", async () => {
  const { sendErrorReport } = await load("https://key@errors.example/1");
  for (let count = 0; count < 5; count++) await sendErrorReport("Page failed", new Error("Lost connection"));
  await sendErrorReport("Another problem", new Error("Lost connection"));
  expect(sent()).toHaveLength(2);
});

test("a failing alert service never breaks the shop", async () => {
  const { reportError, sendErrorReport } = await load("https://key@errors.example/1");
  fetchMock.mockRejectedValue(new Error("offline"));
  expect(() => reportError("Could not count cart items", "odd")).not.toThrow();
  await expect(sendErrorReport("Page failed", new Error("Lost connection"))).resolves.toBeUndefined();
});
