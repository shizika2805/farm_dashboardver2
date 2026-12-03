# Source code references

| File | Relevant lines | Evidence |
|---|---:|---|
| `src/components/camera.tsx` | 10, 112–149, 189–219 | Requested camera size, camera startup, source frames and JPEG encoding / detect request |
| `src/app/api/detect/route.ts` | 12–15, 21–29, 45–93 | Model request, capture persistence, fresh GPS association, scan insertion |
| `src/lib/model.ts` | 1–29 | Model API contract and response validation |
| `src/app/api/captures/route.ts` | 5–30 | Image/video storage, retrieval and deletion API |
| `src/app/api/device/route.ts` | 12–54 | Device telemetry input validation and database writes |
| `src/app/api/farm/route.ts` | 7–17 | Dashboard retrieval of scans, captures, forecasts and telemetry |
| `src/db/schema.ts` | 27–91 | PostgreSQL table/column definitions and relationships; live DB `capture_id` column confirmed |
| `LOOK_UPDRONE_SECTION_3_4_EVIDENCE/3.4.1_Data_Collection_Storage/live_database_verification.md` | — | Redacted live counts, media signatures, GPS/timestamps, capture association and forecast input availability |
| `hardware/pi_camera_stream.py` | 1–20, 70–110 | Configurable JPEG MJPEG stream service; code does not verify physical camera model |
| `hardware/gps_sender.py` | 1–30, 110–177 | GPS serial parsing and retrying telemetry transmission |
