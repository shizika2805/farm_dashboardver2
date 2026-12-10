import test from "node:test";
import assert from "node:assert/strict";
import { dateKey, summarize } from "../src/lib/analytics";
import type { Scan } from "../src/lib/types";

test("date keys can use the farm's time zone", () => {
  assert.equal(dateKey("2026-01-01T01:00:00Z", "America/Los_Angeles"), "2025-12-31");
});

test("summaries exclude uncertain observations from classified totals", () => {
  const base: Scan = { id: "scan", captureId: null, crop: "tomato", status: "healthy", count: 2, confidence: 90, disease: null, latitude: null, longitude: null, source: "camera", capturedAt: new Date().toISOString() };
  const summary = summarize([base, { ...base, id: "unclear", status: "unknown", count: 3 }, { ...base, id: "disease", status: "disease", count: 2 }]);
  assert.equal(summary.total, 4);
  assert.equal(summary.health, 50);
  assert.equal(summary.unknown, 3);
});
