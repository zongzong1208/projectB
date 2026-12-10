import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CATEGORIES, calculateTrack, dateStartTaipei, displayKm, expenseMetrics, haversineMeters, inBounds, parseTaipeiInput, periodBounds, suggestedCategory, validateExpense } from "../js/domain.js";

const iso = (local) => parseTaipeiInput(local);

test("new expense requires positive TWD integer, date-time and category; note is limited", () => {
  assert.deepEqual(validateExpense({ amount: "", occurredAt: "", categoryId: "", note: "" }), {
    amount: "請輸入消費金額。", occurredAt: "請選擇消費時間。", categoryId: "請選擇分類。",
  });
  assert.equal(validateExpense({ amount: "1.5", occurredAt: "now", categoryId: "x", note: "" }).amount, "金額需為大於 0 的整數。");
  assert.equal(validateExpense({ amount: "20", occurredAt: "2026-12-04T09:30", categoryId: "x", note: "x".repeat(501) }).note, "備註最多 500 個字元。");
  assert.deepEqual(validateExpense({ amount: "20", occurredAt: iso("2026-12-04T09:30"), categoryId: "food", note: "x".repeat(500) }), {});
});

test("Asia/Taipei week starts Monday and contains the selected start but excludes next week", () => {
  const bounds = periodBounds("week", "", "", new Date(iso("2026-12-06T23:59")));
  assert.equal(bounds.start.toISOString(), "2026-11-29T16:00:00.000Z");
  assert.equal(inBounds(iso("2026-11-30T00:00"), bounds), true);
  assert.equal(inBounds(iso("2026-12-06T23:59"), bounds), true);
  assert.equal(inBounds(iso("2026-12-07T00:00"), bounds), false);
});

test("custom date interval includes both Taipei calendar dates and rejects reversed dates", () => {
  const bounds = periodBounds("custom", "2026-12-01", "2026-12-03");
  assert.equal(inBounds(iso("2026-12-01T00:00"), bounds), true);
  assert.equal(inBounds(iso("2026-12-03T23:59"), bounds), true);
  assert.equal(inBounds(iso("2026-12-04T00:00"), bounds), false);
  assert.equal(periodBounds("custom", "2026-12-04", "2026-12-03").valid, false);
});

test("monthly report sums amount and category shares to 100 percent", () => {
  const categories = DEFAULT_CATEGORIES.map((name, i) => ({ id: `c${i}`, name, isActive: true }));
  const metrics = expenseMetrics([
    { amount: 120, categoryId: "c0" }, { amount: 80, categoryId: "c1" }, { amount: 50, categoryId: "c0" },
  ], categories);
  assert.equal(metrics.total, 250);
  assert.equal(metrics.count, 3);
  assert.equal(metrics.categoryTotals.find((item) => item.id === "c0").amount, 170);
  assert.equal(Math.round(metrics.categoryTotals.reduce((sum, item) => sum + item.percent, 0)), 100);
});

test("place category suggestions map known types and send unknown types to active Other", () => {
  const categories = [
    { id: "food", name: "餐飲", isActive: true },
    { id: "other", name: "其他", isActive: true },
    { id: "shop", name: "購物", isActive: false },
  ];
  assert.equal(suggestedCategory(categories, "餐飲").id, "food");
  assert.equal(suggestedCategory(categories, "住宿").id, "other");
  assert.equal(suggestedCategory(categories, "購物").id, "other");
  assert.equal(suggestedCategory([{ id: "fallback", name: "餐飲", isActive: true }], "住宿").id, "fallback");
  assert.equal(suggestedCategory([], "住宿"), null);
});

test("Haversine distance uses valid points, drops low-accuracy samples and implausible jumps", () => {
  const points = [
    { sequence: 0, location: { lat: 25, lng: 121 }, recordedAt: "2026-12-04T00:00:00.000Z", accuracyMeters: 10 },
    { sequence: 1, location: { lat: 25.001, lng: 121 }, recordedAt: "2026-12-04T00:01:00.000Z", accuracyMeters: 20 },
    { sequence: 2, location: { lat: 25.002, lng: 121 }, recordedAt: "2026-12-04T00:02:00.000Z", accuracyMeters: 101 },
    { sequence: 3, location: { lat: 25.003, lng: 121 }, recordedAt: "2026-12-04T00:03:00.000Z", accuracyMeters: 20 },
    { sequence: 4, location: { lat: 25.7, lng: 121.8 }, recordedAt: "2026-12-04T00:03:05.000Z", accuracyMeters: 10 },
    { sequence: 5, recordedAt: "2026-12-04T00:04:00.000Z", accuracyMeters: 8 },
    { sequence: 6, location: { lat: 25.004, lng: 181 }, recordedAt: "2026-12-04T00:05:00.000Z", accuracyMeters: 8 },
  ];
  const result = calculateTrack(points);
  const segment = haversineMeters(points[0].location, points[1].location);
  assert.equal(result.usablePoints.length, 4);
  assert.equal(result.distanceAvailable, true);
  assert.equal(result.validSegments.length, 2);
  assert.ok(Math.abs(result.distanceMeters - segment * 3) < 2);
  assert.equal(displayKm(1585), "1.59");
  assert.equal(calculateTrack(points.slice(0, 1)).distanceAvailable, false);
});

test("Taipei midnight is represented as the correct UTC boundary", () => {
  assert.equal(dateStartTaipei("2026-12-04").toISOString(), "2026-12-03T16:00:00.000Z");
});
