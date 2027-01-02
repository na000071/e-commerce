import { test as plainTest } from "@playwright/test";
import { addProduct, createAccount, signIn } from "./shopper";
import { expect, replay, test } from "./visitor";

test("every page carries protective headers and a content policy of its own", async ({ page }) => {
  const nonces = new Set<string | undefined>();
  for (const path of ["/", "/products/black-soap", "/sign-in", "/does-not-exist", "/"]) {
    const headers = (await page.request.get(path)).headers();
    expect(headers, path).toMatchObject({
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "referrer-policy": "strict-origin-when-cross-origin",
      "strict-transport-security": "max-age=63072000",
    });
    expect(headers["x-powered-by"], path).toBeUndefined();
    const policy = headers["content-security-policy"] ?? "";
    expect(policy, path).toContain("frame-ancestors 'none'");
    expect(policy.match(/script-src [^;]*/)?.[0], path).not.toContain("unsafe");
    nonces.add(policy.match(/'nonce-([^']+)'/)?.[1]);
  }
  expect(nonces.size).toBe(5);
});

// Uses the plain test, because blocked content is exactly what this one expects.
plainTest("a script that someone manages to put in a page does not run", async ({ page }) => {
  await page.goto("/shop");
  const blocked = await page.evaluate(async () => {
    const names: string[] = [];
    document.addEventListener("securitypolicyviolation", (event) => names.push(event.effectiveDirective));
    const holder = document.createElement("div");
    holder.innerHTML = `<img src="/none.png" onerror="window.name = 'attacked'">`;
    document.body.append(holder);
    const script = document.createElement("script");
    script.textContent = "window.name = 'attacked'";
    document.body.append(script);
    const link = document.createElement("a");
    link.href = "javascript:window.name = 'attacked'";
    document.body.append(link);
    link.click();
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return { names: names.sort(), name: window.name };
  });
  expect(blocked).toEqual({ names: ["script-src-attr", "script-src-elem", "script-src-elem"], name: "" });
});

test("another website cannot send a form in a shopper's name", async ({ page }) => {
  await signIn(page, await createAccount(page));
  await expect(page).toHaveURL("/account");
  await page.goto("/products/henna-paste");
  const sent = page.waitForRequest((request) => request.method() === "POST");
  await addProduct(page, "henna-paste", "1");
  const request = await sent;
  const headers: Record<string, string> = { ...(await request.allHeaders()), origin: "https://attacker.example" };
  delete headers["content-length"];
  const reply = await page.request.post(request.url(), { headers, data: request.postDataBuffer() ?? "" });
  expect(reply.ok()).toBe(false);
  await page.goto("/cart");
  await expect(page.getByLabel("Quantity")).toHaveValue("1");
  // The same request from the shop itself works, so the one above failed because of where it came from.
  await replay(page, request, 1);
  await page.reload();
  await expect(page.getByLabel("Quantity")).toHaveValue("2");
});

test("sign-in and cart cookies are out of reach of scripts and of other websites", async ({ page }) => {
  await addProduct(page, "henna-paste", "1");
  const guestCookies = await page.context().cookies();
  await page.goto("/sign-in");
  await signIn(page, await createAccount(page));
  await expect(page).toHaveURL("/account");
  const cookies = [...guestCookies, ...(await page.context().cookies())];
  expect(cookies.length).toBeGreaterThanOrEqual(2);
  for (const { name, httpOnly, secure, sameSite } of cookies) {
    expect({ httpOnly, secure, sameSite }, name).toEqual({ httpOnly: true, secure: true, sameSite: "Lax" });
  }
  expect(await page.evaluate(() => document.cookie)).toBe("");
});

test("addresses meant for other computers refuse visitors", async ({ page }) => {
  const { request } = page;
  expect((await request.get("/api/cron/clean-up")).status()).toBe(404);
  expect((await request.get("/api/cron/clean-up", { headers: { authorization: "Bearer guess" } })).status()).toBe(404);
  expect((await request.post("/api/webhooks/stripe", { data: "{}" })).status()).toBe(400);
  const forged = { "stripe-signature": "t=1,v1=00" };
  expect((await request.post("/api/webhooks/stripe", { data: "{}", headers: forged })).status()).toBe(400);
  expect((await request.get("/api/auth/get-session")).status()).toBe(404);
  expect(await (await request.get("/checkout/status?checkout=01a2d38f-4cbe-74e6-8de5-d6215badc814")).json()).toBeNull();
  for (const id of ["any", "01a2d38f-4cbe-74e6-8de5-d6215badc814", "..%2F..%2F.env.local"]) {
    expect((await request.get(`/images/${id}`)).status(), id).toBe(404);
  }
  // The picture resizer works for uploaded pictures only.
  for (const url of ["https://attacker.example/a.png", "/icon.svg", "/api/cron/clean-up"]) {
    expect((await request.get(`/_next/image?url=${encodeURIComponent(url)}&w=384&q=75`)).status(), url).toBe(400);
  }
});
