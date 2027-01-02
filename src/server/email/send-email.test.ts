// @vitest-environment node
import { beforeEach, expect, test, vi } from "vitest";

const env = vi.hoisted((): Record<string, string | undefined> => ({}));
vi.mock("@/env", () => ({ env }));
vi.mock("node:timers/promises", () => ({ setTimeout: () => Promise.resolve() }));

const email = { to: "sara@example.com", subject: "Your order", text: "Thank you." };
const fetchMock = vi.fn<typeof fetch>();

async function load(values: Record<string, string>) {
  vi.resetModules();
  for (const name of Object.keys(env)) delete env[name];
  Object.assign(env, values);
  return import("./send-email");
}
const withResend = () => load({ RESEND_API_KEY: "re_sample", EMAIL_FROM: "orders@shop.example" });
const refuse = (status: number, name: string) =>
  Response.json({ name, message: "Problem with sara@example.com" }, { status });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

test("email is off until both the key and the sender are set", async () => {
  expect((await load({})).canSendEmail).toBe(false);
  expect((await load({ RESEND_API_KEY: "re_sample" })).canSendEmail).toBe(false);
  await expect((await load({})).sendEmail(email)).rejects.toThrow("No email service");
  expect((await withResend()).canSendEmail).toBe(true);
});

test("sends the email from the shop's own address", async () => {
  fetchMock.mockResolvedValue(Response.json({ id: "1" }));
  await (await withResend()).sendEmail(email);
  const [address, request] = fetchMock.mock.calls[0] ?? [];
  expect(address).toBe("https://api.resend.com/emails");
  expect(request?.headers).toMatchObject({ Authorization: "Bearer re_sample", "User-Agent": expect.any(String) });
  expect(JSON.parse(String(request?.body))).toEqual({ from: "Moroccan Kanz <orders@shop.example>", ...email });
});

test("tries again after a passing problem, without risking a second copy", async () => {
  fetchMock
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(refuse(429, "rate_limit_exceeded"))
    .mockResolvedValueOnce(Response.json({ id: "1" }));
  await (await withResend()).sendEmail(email);
  const keys = fetchMock.mock.calls.map(([, request]) => new Headers(request?.headers).get("idempotency-key"));
  expect(keys).toHaveLength(3);
  expect(new Set(keys).size).toBe(1);
});

test("gives up after three attempts, or at once when trying again cannot help", async () => {
  const { sendEmail } = await withResend();
  fetchMock.mockImplementation(async () => refuse(500, "application_error"));
  await expect(sendEmail(email)).rejects.toThrow("500 application_error");
  expect(fetchMock).toHaveBeenCalledTimes(3);

  fetchMock.mockReset().mockResolvedValue(refuse(403, "validation_error"));
  const error = await sendEmail(email).catch((reason: Error) => reason.message);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(error).not.toContain("sara@example.com");
});
