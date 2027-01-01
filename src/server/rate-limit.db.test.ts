import { afterAll, beforeEach, expect, test } from "vitest";
import { eraseEverything } from "../../tests/support/database";
import { db } from "./db";
import { enforceRateLimit } from "./rate-limit";

beforeEach(() => eraseEverything(db));
afterAll(() => db.$disconnect());

test("attempts above the limit are refused, even when they arrive together", async () => {
  const attempts = await Promise.allSettled(Array.from({ length: 9 }, () => enforceRateLimit("a", 5, 60)));
  expect(attempts.filter((attempt) => attempt.status === "fulfilled")).toHaveLength(5);
  await expect(enforceRateLimit("a", 5, 60)).rejects.toMatchObject({ code: "RATE_LIMITED" });
  await expect(enforceRateLimit("b", 5, 60)).resolves.toBeUndefined();
});

test("the window lasts as long as asked, then starts again", async () => {
  await enforceRateLimit("a", 1, 60);
  const { resetsAt } = await db.rateLimit.findUniqueOrThrow({ where: { key: "a" } });
  expect(Math.abs(resetsAt.getTime() - Date.now() - 60_000)).toBeLessThan(10_000);

  await db.rateLimit.update({ where: { key: "a" }, data: { resetsAt: new Date(Date.now() - 1000) } });
  await expect(enforceRateLimit("a", 1, 60)).resolves.toBeUndefined();
  await expect(enforceRateLimit("a", 1, 60)).rejects.toMatchObject({ code: "RATE_LIMITED" });
});
