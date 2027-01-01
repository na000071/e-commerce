import { rm } from "node:fs/promises";
import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { db } from "@/server/db";
import { eraseEverything } from "../../../tests/support/database";
import { databaseTestOutbox, findToken, readEmails } from "../../../tests/support/outbox";
import {
  changeName,
  changePassword,
  confirmEmailAddress,
  requestPasswordReset,
  resetPassword,
  signIn,
  signOut,
  signUp,
} from "./accounts";
import { auth } from "./auth";

const email = "sara@example.com";
const password = "first password";
const person = { name: "Sara", email, password };
const noCookies = new Headers();

beforeEach(async () => {
  await eraseEverything(db);
  await rm(databaseTestOutbox, { recursive: true, force: true });
});
afterAll(() => db.$disconnect());

const inbox = (to = email) => readEmails(databaseTestOutbox, to);
const lastToken = async () => findToken((await inbox()).at(-1));

async function createConfirmedAccount() {
  await signUp(person);
  await confirmEmailAddress(await lastToken());
}

/** Signs in and returns headers carrying the session cookie, as a browser would. */
async function openSession(withPassword = password): Promise<Headers> {
  const { headers } = await auth.api.signInEmail({ body: { email, password: withPassword }, returnHeaders: true });
  return new Headers({ cookie: headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ") });
}

const whoIs = async (headers: Headers) => (await auth.api.getSession({ headers }))?.user;

describe("creating an account", () => {
  test("the password is stored only as a hash, and a new account is an ordinary customer", async () => {
    await signUp({ ...person, role: "ADMIN", emailVerified: true } as typeof person);
    const user = await db.user.findUniqueOrThrow({ where: { email }, include: { accounts: true } });
    expect(user).toMatchObject({ role: "CUSTOMER", emailVerified: false });
    expect(user.accounts[0]?.password).toBeTruthy();
    expect(JSON.stringify(user)).not.toContain(password);
  });

  test("nobody can sign in before confirming, and trying sends a fresh link", async () => {
    await signUp(person);
    await expect(signIn(person, noCookies)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await inbox()).toHaveLength(2);
    expect(await db.session.count()).toBe(0);
    await confirmEmailAddress(await lastToken());
    await expect(signIn(person, noCookies)).resolves.toHaveProperty("userId");
  });

  test("an email already in use gives the same reply, changes nothing and tells its owner", async () => {
    await createConfirmedAccount();
    await expect(signUp({ name: "Mallory", email, password: "another password" })).resolves.toBeUndefined();
    expect(await db.user.count()).toBe(1);
    expect((await inbox()).at(-1)).toContain("You already have one");
    await expect(signIn(person, noCookies)).resolves.toHaveProperty("userId");
  });

  test("emails never repeat the name typed at sign-up", async () => {
    await signUp({ ...person, name: "Visit evil.example" });
    expect((await inbox()).join()).not.toContain("evil.example");
  });

  test("an altered confirmation link is refused", async () => {
    await signUp(person);
    await expect(confirmEmailAddress(`${await lastToken()}x`)).rejects.toMatchObject({ code: "CONFLICT" });
    expect((await db.user.findFirstOrThrow()).emailVerified).toBe(false);
  });
});

describe("signing in and out", () => {
  test("a wrong password and an unknown email get the same answer", async () => {
    await createConfirmedAccount();
    const reply = (input: typeof person) => signIn(input, noCookies).catch((error: Error) => error.message);
    const wrongPassword = await reply({ ...person, password: "wrong password" });
    expect(wrongPassword).toContain("don’t match");
    expect(await reply({ ...person, email: "nobody@example.com" })).toBe(wrongPassword);
  });

  test("the session knows the role, keeps no network address, and ends at sign-out", async () => {
    await createConfirmedAccount();
    await db.user.updateMany({ data: { role: "ADMIN" } });
    const headers = await openSession();
    expect(await whoIs(headers)).toMatchObject({ email, role: "ADMIN" });
    expect((await db.session.findFirstOrThrow()).ipAddress).toBeFalsy();
    await signOut(headers);
    expect(await whoIs(headers)).toBeUndefined();
  });

  test("an altered or expired session is refused", async () => {
    await createConfirmedAccount();
    const headers = await openSession();
    const altered = new Headers({ cookie: (headers.get("cookie") ?? "").replace(/=(.)/, (_, c) => `=${c === "a" ? "b" : "a"}`) });
    expect(await whoIs(altered)).toBeUndefined();
    await db.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await whoIs(headers)).toBeUndefined();
  });
});

describe("forgotten passwords", () => {
  test("a reset link works once, signs out every device and tells the owner", async () => {
    await createConfirmedAccount();
    const oldDevice = await openSession();
    await requestPasswordReset(email);
    const token = await lastToken();
    expect(JSON.stringify(await db.verification.findMany())).not.toContain(token);

    await resetPassword(token, "second password");
    expect(await whoIs(oldDevice)).toBeUndefined();
    expect((await inbox()).at(-1)).toContain("was just changed");
    await expect(signIn(person, noCookies)).rejects.toMatchObject({ code: "INVALID" });
    await expect(signIn({ ...person, password: "second password" }, noCookies)).resolves.toHaveProperty("userId");
    await expect(resetPassword(token, "third password")).rejects.toMatchObject({ code: "CONFLICT" });
  });

  test("an expired link is refused", async () => {
    await createConfirmedAccount();
    await requestPasswordReset(email);
    await db.verification.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    await expect(resetPassword(await lastToken(), "second password")).rejects.toMatchObject({ code: "CONFLICT" });
  });

  test("an unknown email is accepted quietly and nothing is sent", async () => {
    await expect(requestPasswordReset("nobody@example.com")).resolves.toBeUndefined();
    expect(await inbox("nobody@example.com")).toEqual([]);
  });

  test("resetting takes over an account someone else started with this email", async () => {
    await signUp({ ...person, name: "Mallory", password: "mallory's choice" });
    await requestPasswordReset(email);
    await resetPassword(await lastToken(), password);
    await expect(signIn(person, noCookies)).resolves.toHaveProperty("userId");
    await expect(signIn({ ...person, password: "mallory's choice" }, noCookies)).rejects.toMatchObject({ code: "INVALID" });
  });
});

describe("changing details", () => {
  test("a new password needs the current one and signs out other devices", async () => {
    await createConfirmedAccount();
    const [here, elsewhere] = [await openSession(), await openSession()];
    await expect(
      changePassword({ currentPassword: "wrong password", newPassword: "second password" }, here),
    ).rejects.toMatchObject({ fields: { currentPassword: expect.any(String) } });
    expect(await whoIs(elsewhere)).toBeDefined();

    await changePassword({ currentPassword: password, newPassword: "second password" }, here);
    expect(await whoIs(elsewhere)).toBeUndefined();
    expect((await inbox()).at(-1)).toContain("was just changed");
    await expect(openSession("second password")).resolves.toBeDefined();
  });

  test("a name change needs a session and affects only its owner", async () => {
    await createConfirmedAccount();
    await db.user.create({ data: { name: "Omar", email: "omar@example.com" } });
    await expect(changeName("X", noCookies)).rejects.toThrow();
    await changeName("Sara B", await openSession());
    expect((await db.user.findMany({ orderBy: { email: "asc" } })).map((user) => user.name)).toEqual(["Omar", "Sara B"]);
  });
});
