import { randomInt } from "node:crypto";
import { test as base, type Page, type Request } from "@playwright/test";

export { expect } from "@playwright/test";

/** Gives each test its own network address, so attempt limits in one test never affect another. */
export const test = base.extend({
  extraHTTPHeaders: async ({}, provide) => {
    await provide({ "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}` });
  },
});

/** Repeats a form's request without the browser, as an attacker's script would. Returns the replies. */
export async function replay(page: Page, request: Request, times: number): Promise<string[]> {
  const sent = await request.allHeaders();
  const names = ["accept", "content-type", "next-action", "next-router-state-tree", "origin"];
  const headers = Object.fromEntries(names.map((name) => [name, sent[name] ?? ""]));
  const replies: string[] = [];
  while (replies.length < times) {
    const batch = Array.from({ length: Math.min(5, times - replies.length) }, async () =>
      (await page.request.post(request.url(), { headers, data: request.postDataBuffer() ?? "" })).text(),
    );
    replies.push(...(await Promise.all(batch)));
  }
  return replies;
}
