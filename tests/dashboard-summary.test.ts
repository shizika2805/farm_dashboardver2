import test from "node:test";
import assert from "node:assert/strict";
import { dashboardTotals } from "../src/lib/dashboard";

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
