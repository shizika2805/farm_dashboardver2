# Prediction source references

| File | Relevant lines | Evidence |
|---|---:|---|
| `src/lib/analytics.ts` | 25–39 | Daily crop health/risk aggregation |
| `src/lib/analytics.ts` | 41–69 | Direct least-squares calculation, minimum samples, future estimates and summary |
| `src/lib/analytics.ts` | 70–84 | Saved forecast MAE comparison |
| `src/app/api/predictions/route.ts` | 15–60 | GET persisted snapshots; POST obtains scans, calculates and upserts snapshots |
| `src/components/farm-app.tsx` | 90 onward (refresh flow) | Conditional persistence call when forecast summary is available |
| `src/components/history-view.tsx` | 20 onward | Prediction chart, start date, trend disclaimer and validation display |
| `src/db/schema.ts` | 58–71 | Forecast snapshot fields and version |
