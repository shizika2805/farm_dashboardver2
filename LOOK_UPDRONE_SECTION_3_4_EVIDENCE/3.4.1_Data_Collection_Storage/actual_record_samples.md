# Redacted record evidence from existing backup

Source: live PostgreSQL, read-only query after the user started the service. The sample below is associated with a non-demo account; account identifier and exact coordinates are omitted. It represents a stored model classification, not independently verified plant-health ground truth.

| Crop | Stored status | Finding | Confidence | Source | Timestamp (backup local offset) | GPS fields present? |
|---|---|---|---:|---|---|---|
| Ampalaya (`bitter-gourd`) | Disease | Late Blight | 75.7% | camera | 2026-11-26 00:46:51 +08 | Yes |

The live database contains 159 non-demo camera scan rows across three accounts, timestamped from 2026-11-26 through 2026-11-27. The current schema has `capture_id`, but none of these scan rows link to a capture. The 79 capture records are all marked `scans_saved=false` and contain no client ID.

The live database contains 61 non-demo JPEG captures and 18 non-demo WebM recordings. All 79 data URLs passed base64 and expected leading-signature checks in memory. This is not a full media decode or visual comparison.
