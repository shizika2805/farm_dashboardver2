import assert from "node:assert/strict";
import test from "node:test";
import { dateKey, evaluateSavedForecasts, predictionSeries } from "../src/lib/analytics";
import type { PredictionSnapshot, Scan } from "../src/lib/types";

function scan(day: string, status: Scan["status"] = "healthy"): Scan {
  return { id: day, crop: "tomato", status, count: 1, confidence: 90, disease: null, latitude: null, longitude: null, altitude: null, captureId: null, source: "camera", capturedAt: `${day}T12:00:00`, farmId: null };
}

test("saved forecast evaluation uses later classified observations only", () => {
  const targetDate = dateKey(new Date(Date.now() - 2 * 86400000));
  const prediction: PredictionSnapshot = { id: "prediction", crop: "tomato", issueDate: dateKey(new Date(Date.now() - 10 * 86400000)), targetDate, risk: 25, sampleDays: 7, modelVersion: "linear-trend-14d-v1", generatedAt: new Date().toISOString() };
  const result = evaluateSavedForecasts([prediction], [scan(targetDate)]);
  assert.deepEqual(result, { comparisons: 1, meanAbsoluteError: 25 });
  assert.equal(evaluateSavedForecasts([prediction], [scan(targetDate, "unknown")]), null);
});

test("trend output stays absent when a crop has fewer than seven scanned days", () => {
  const scans = Array.from({ length: 6 }, (_, index) => scan(dateKey(new Date(Date.now() - index * 86400000))));
  const series = predictionSeries(scans, dateKey(new Date(Date.now() + 86400000)));
  assert.ok(series.slice(-7).every(point => point["tomato-forecast"] === undefined));
});

test("trend weights each day's exact affected rate by its observation count", () => {
  const day = (offset: number) => {
    const value = new Date();
    value.setUTCDate(value.getUTCDate() + offset);
    return value.toISOString().slice(0, 10);
  };
  const scans: Scan[] = [];
  for (let daysAgo = 6; daysAgo >= 1; daysAgo--) {
    const observation = scan(day(-daysAgo), "healthy");
    observation.count = 100;
    observation.capturedAt = `${day(-daysAgo)}T12:00:00.000Z`;
    scans.push(observation);
  }
  const lastDay = scan(day(0), "disease");
  lastDay.capturedAt = `${day(0)}T12:00:00.000Z`;
  scans.push(lastDay);

  const forecast = predictionSeries(scans, day(1), 30, "UTC").slice(-7);
  assert.ok(forecast.every(point => typeof point["tomato-forecast"] === "number"));
  // Six 100-observation healthy days outweigh one single-observation disease day.
  assert.equal(forecast[6]["tomato-forecast"], 2.2);
});

test("date keys can use the farm's time zone for saved predictions", () => {
  assert.equal(dateKey("2025-01-01T16:30:00.000Z", "Asia/Manila"), "2025-01-02");
});

test("saved forecast evaluation groups outcomes by the farm time zone", () => {
  const prediction: PredictionSnapshot = {
    id: "prediction-local-day", crop: "tomato", issueDate: "2025-12-31", targetDate: "2026-01-01",
    risk: 50, sampleDays: 7, modelVersion: "test", generatedAt: "2025-12-31T12:00:00Z",
  };
  const outcome = scan("2026-01-02", "disease");
  outcome.capturedAt = "2026-01-02T01:00:00Z";
  const result = evaluateSavedForecasts([prediction], [outcome], "America/Los_Angeles");
  assert.equal(result?.comparisons, 1);
});
