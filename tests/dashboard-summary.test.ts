import test from "node:test";
import assert from "node:assert/strict";
import { dashboardTotals, summarizeCachedScans } from "../src/lib/dashboard";

test("totals use recorded counts once and include unknown classifications", () => {
  const result = dashboardTotals([
    { crop: "tomato", status: "healthy", count: 10 },
    { crop: "tomato", status: "disease", count: 3 },
    { crop: "chili", status: "pest", count: 2 },
    { crop: "bitter-gourd", status: "wilting", count: 4 },
    { crop: "tomato", status: "other", count: 1 },
    { crop: "unknown", status: "healthy", count: 5 },
  ]);
  assert.equal(result.observations, 25);
  assert.equal(result.attention, 9);
  assert.equal(result.crops.tomato.unknown, 1);
  assert.equal(result.otherCrops, 5);
});
test("empty groups show zero, not invented data", () => {
  const result = dashboardTotals([]);
  assert.equal(result.observations, 0);
  assert.equal(result.attention, 0);
  assert.equal(result.crops.chili.healthy, 0);
});


test("offline summary groups cached scans within the selected period", () => {
  const now = Date.parse("2026-12-10T12:00:00Z");
  const row = { id: "a", captureId: null, crop: "tomato" as const, status: "healthy" as const, count: 2, confidence: 80, disease: null, latitude: null, longitude: null, source: "camera", capturedAt: "2026-12-09T12:00:00Z" };
  const result = summarizeCachedScans([row, { ...row, id: "b", count: 3 }, { ...row, id: "c", capturedAt: "2026-11-01T12:00:00Z" }, { ...row, id: "d", capturedAt: "2026-12-11T12:00:00Z" }], 7, now);
  assert.equal(result.groups[0].count, 5);
  assert.equal(result.recent.length, 2);
  assert.equal(result.recent[0].id, "b");
});
