import { afterAll, beforeEach, expect, test } from "vitest";
import { addressInput } from "@/lib/account-input";
import { db } from "@/server/db";
import { eraseEverything } from "../../../tests/support/database";
import {
  createAddress,
  getAddress,
  listAddresses,
  maxAddresses,
  removeAddress,
  setDefaultAddress,
  updateAddress,
} from "./addresses";

const input = (line1: string) =>
  addressInput.parse({ fullName: "Sara", line1, city: "Ottawa", region: "ON", postalCode: "K1A 0B1" });

let sara: string;
let omar: string;
beforeEach(async () => {
  await eraseEverything(db);
  sara = (await db.user.create({ data: { name: "Sara", email: "sara@example.com" } })).id;
  omar = (await db.user.create({ data: { name: "Omar", email: "omar@example.com" } })).id;
});
afterAll(() => db.$disconnect());

const summary = async (userId: string) =>
  (await listAddresses(userId)).map(({ line1, isDefault }) => (isDefault ? `${line1} (default)` : line1));
const idOf = async (line1: string) => (await db.address.findFirstOrThrow({ where: { line1 } })).id;

test("there is always exactly one default", async () => {
  for (const line1 of ["A", "B", "C"]) await createAddress(sara, input(line1));
  expect(await summary(sara)).toEqual(["A (default)", "B", "C"]);
  await setDefaultAddress(sara, await idOf("C"));
  expect(await summary(sara)).toEqual(["C (default)", "A", "B"]);
  await removeAddress(sara, await idOf("C"));
  expect(await summary(sara)).toEqual(["A (default)", "B"]);
  await updateAddress(sara, await idOf("A"), input("A2"));
  expect(await summary(sara)).toEqual(["A2 (default)", "B"]);
});

test("nobody can see or change someone else's address", async () => {
  await createAddress(sara, input("A"));
  const id = await idOf("A");
  expect(await listAddresses(omar)).toEqual([]);
  expect(await getAddress(omar, id)).toBeNull();
  await expect(updateAddress(omar, id, input("Stolen"))).rejects.toMatchObject({ code: "NOT_FOUND" });
  await expect(setDefaultAddress(omar, id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  await removeAddress(omar, id);
  expect(await summary(sara)).toEqual(["A (default)"]);
});

test("simultaneous changes still leave one default and respect the limit", async () => {
  const results = await Promise.allSettled(
    Array.from({ length: maxAddresses + 2 }, (_, index) => createAddress(sara, input(`Street ${index}`))),
  );
  expect(results.filter(({ status }) => status === "rejected")).toHaveLength(2);
  const ids = (await listAddresses(sara)).map(({ id }) => id);
  await Promise.all(ids.slice(0, 5).map((id) => setDefaultAddress(sara, id)));
  expect(await db.address.count({ where: { userId: sara, isDefault: true } })).toBe(1);
});
