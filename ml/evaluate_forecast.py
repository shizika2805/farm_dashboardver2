#!/usr/bin/env python3
"""Back-test the dashboard's 7-day linear risk trend on an exported scan CSV.

Run: python ml/evaluate_forecast.py look-updrone-crop-report-YYYY-MM-DD.csv
Each rolling forecast uses only earlier recorded days. Days without scans are
excluded, and unknown classifications do not count as healthy or affected.
"""
import csv
import sys
from collections import defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path

CROPS = {"Bitter gourd": "bitter-gourd", "Chili": "chili", "Tomato": "tomato"}
KNOWN = {"healthy", "wilting", "disease", "pest"}


def load(path):
    counts = defaultdict(lambda: defaultdict(lambda: [0, 0]))
    with Path(path).open(newline="", encoding="utf-8-sig") as source:
        for row in csv.DictReader(source):
            crop = CROPS.get((row.get("Crop") or "").strip())
            status = (row.get("Classification") or "").strip().lower()
            if crop not in CROPS.values() or status not in KNOWN:
                continue
            raw_date = (row.get("Date") or "").strip()
            try:
                day = datetime.fromisoformat(raw_date.replace("Z", "+00:00")).date()
                number = max(1, int(row.get("Observations") or 1))
            except (ValueError, TypeError):
                continue
            counts[crop][day][0] += number
            counts[crop][day][1] += number if status != "healthy" else 0
    return counts


def predict(history, target, forecast_origin):
    """Fit the same straight-line trend to the last 14 calendar days."""
    origin = forecast_origin - timedelta(days=14)
    days = [origin + timedelta(days=i) for i in range(14)]
    samples = [(i, history[day][1] / history[day][0] * 100)
               for i, day in enumerate(days) if day in history and history[day][0]]
    if len(samples) < 7:
        return None
    mx = sum(x for x, _ in samples) / len(samples)
    my = sum(y for _, y in samples) / len(samples)
    den = sum((x - mx) ** 2 for x, _ in samples)
    slope = sum((x - mx) * (y - my) for x, y in samples) / den if den else 0
    offset = (target - (origin + timedelta(days=13))).days
    return max(0, min(100, my + slope * (13 + offset - mx)))


def main():
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python ml/evaluate_forecast.py exported-scan-report.csv")
    data = load(sys.argv[1])
    total_forecasts = 0
    for crop, daily in sorted(data.items()):
        dates = sorted(daily)
        errors, baseline_errors = [], []
        origins = 0
        for origin in dates:
            history = {day: values for day, values in daily.items() if origin - timedelta(days=14) <= day < origin}
            if len(history) < 7:
                continue
            last_day = max(history)
            baseline = history[last_day][1] / history[last_day][0] * 100
            predictions = [predict(history, origin + timedelta(days=i), origin) for i in range(7)]
            actual = [daily.get(origin + timedelta(days=i)) for i in range(7)]
            paired = [(p, a) for p, a in zip(predictions, actual) if p is not None and a and a[0]]
            if not paired:
                continue
            origins += 1
            errors.extend(abs(p - values[1] / values[0] * 100) for p, values in paired)
            baseline_errors.extend(abs(baseline - values[1] / values[0] * 100) for _, values in paired)
        if errors:
            total_forecasts += len(errors)
            print(f"{crop}: {len(errors)} forecast-days from {origins} origins; "
                  f"trend MAE {sum(errors) / len(errors):.1f} percentage points; "
                  f"persistence MAE {sum(baseline_errors) / len(baseline_errors):.1f}")
        else:
            print(f"{crop}: insufficient historical coverage for a 7-day back-test")
    if not total_forecasts:
        raise SystemExit("No back-test scores: export more dated scans with at least 7 scanned days before a forecast window.")
    print("Scores are retrospective diagnostics, not evidence of future disease risk accuracy.")


if __name__ == "__main__":
    main()
