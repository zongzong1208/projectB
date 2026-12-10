import test from "node:test";
import assert from "node:assert/strict";
import { mockService } from "../js/mock-service.js";

class MemoryStorage {
  values = new Map();
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
}

test("mock accounts keep seeded and saved records separated by UID", async () => {
  globalThis.localStorage = new MemoryStorage();
  const users = await mockService.getUsers();
  const first = await mockService.load(users[0].uid);
  const second = await mockService.load(users[1].uid);
  assert.equal(first.categories.length, 8);
  assert.equal(second.categories.length, 8);
  assert.notEqual(first.expenses[0].id, second.expenses[0].id);
  const originalSecondTotal = second.expenses.reduce((sum, item) => sum + item.amount, 0);
  first.expenses.push({ id: "isolation-check", amount: 9099, categoryId: first.categories[0].id });
  await mockService.save(users[0].uid, first);
  const rereadFirst = await mockService.load(users[0].uid);
  const rereadSecond = await mockService.load(users[1].uid);
  assert.equal(rereadFirst.expenses.some((item) => item.id === "isolation-check"), true);
  assert.equal(rereadSecond.expenses.some((item) => item.id === "isolation-check"), false);
  assert.equal(rereadSecond.expenses.reduce((sum, item) => sum + item.amount, 0), originalSecondTotal);
});

test("merchant suggestions match names or addresses and exclude unrelated fixtures", async () => {
  const all = await mockService.suggestPlaces();
  assert.equal(all.length, 3);
  assert.deepEqual((await mockService.suggestPlaces("咖啡")).map((place) => place.placeId), ["place-cafe"]);
  assert.deepEqual((await mockService.suggestPlaces("松高路")).map((place) => place.placeId), ["place-mart"]);
  assert.deepEqual(await mockService.suggestPlaces("沒有這家商店"), []);
});
