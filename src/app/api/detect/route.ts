import { and, desc, eq } from "drizzle-orm";
import { db } from "@/data/db";
import { captures, scans, settings, telemetry } from "@/data/db/schema";
import { getFarm } from "@/data/farms";
import { apiError, requireUser } from "@/lib/auth";
import { cleanDetections, modelConfigured, runModel } from "@/lib/model";
import { logDiagnostic } from "@/lib/logger";

export const dynamic = "force-dynamic";
const lastCall = new Map<string, number>();
const lastRecord = new Map<string, number>();

/** Live camera frames come here. The frame is passed to your model server and the results are saved. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if (!modelConfigured()) return Response.json({ connected: false, detections: [] });
    if (Number(request.headers.get("content-length") || 0) > 2_000_000) return Response.json({ connected: true, error: "The camera frame is too large." }, { status: 413 });
    const now = Date.now();
    if (now - (lastCall.get(user.id) || 0) < 700) return Response.json({ connected: true, error: "Too many requests." }, { status: 429 });
    if (lastCall.size > 5000) { lastCall.clear(); lastRecord.clear(); }
    lastCall.set(user.id, now);
    const body = await request.json();
    const farm = await getFarm(user.id, body.farmId);
    const image = typeof body.image === "string" && body.image.length < 1_900_000 ? /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(body.image) : null;
    if (!image) return Response.json({ connected: true, error: "Send one JPEG camera frame." }, { status: 400 });
    // A farmer-requested observation is durable evidence even when the model
    // is unavailable or returns no confident classification.
    const clientId = body.clientId;
    if (clientId !== undefined && (typeof clientId !== "string" || !/^[0-9a-f-]{36}$/i.test(clientId))) return Response.json({ connected: true, error: "Invalid upload identifier." }, { status: 400 });
    const recordRequested = body.record === true;
    const [existingCapture] = recordRequested && clientId
      ? await db.select({ id: captures.id, scansSaved: captures.scansSaved }).from(captures)
          .where(and(eq(captures.userId, user.id), eq(captures.farmId, farm.id), eq(captures.clientId, clientId))).limit(1)
      : [];
    const record = recordRequested && (!!existingCapture || now - (lastRecord.get(user.id) || 0) >= 8000);
    let savedCaptureId: string | undefined;
    if (record) {
      if (existingCapture) savedCaptureId = existingCapture.id;
      else {
        const [capture] = await db.insert(captures).values({
          userId: user.id,
          farmId: farm.id,
          type: "capture",
          dataUrl: body.image,
          clientId: clientId || null,
          isDemo: user.isDemo,
        }).onConflictDoNothing().returning({ id: captures.id });
        savedCaptureId = capture?.id;
        if (!savedCaptureId && clientId) {
          const [retry] = await db.select({ id: captures.id }).from(captures)
            .where(and(eq(captures.userId, user.id), eq(captures.farmId, farm.id), eq(captures.clientId, clientId))).limit(1);
          if (!retry) return Response.json({ connected: true, error: "Upload identifier belongs to another farm." }, { status: 409 });
          savedCaptureId = retry.id;
        }
      }
      if (savedCaptureId) lastRecord.set(user.id, now);
    }
    const [config] = await db.select().from(settings).where(eq(settings.userId, user.id)).limit(1);
    if (!config) return Response.json({ connected: true, error: "Farm settings are missing." }, { status: 400 });
    let raw: unknown[];
    try {
      raw = await runModel(image[1], config.selectedCrop, config.confidence);
    } catch (error) {
      logDiagnostic("error", "model", "request_failed", { errorType: error instanceof Error ? error.name : "unknown" });
      return Response.json({ connected: true, error: "The model server did not answer. Check that it is running.", savedCaptureId }, { status: 502 });
    }
    const detections = cleanDetections(raw, config.confidence, config.selectedCrop);
    const known = detections.filter(detection => detection.crop !== "unknown");
    // Use the latest fresh coordinates from the physical drone GPS.
    // Never use the farmer's browser or laptop location.
    const [dronePosition] = await db
      .select({
        latitude: telemetry.latitude,
        longitude: telemetry.longitude,
        updatedAt: telemetry.updatedAt,
      })
      .from(telemetry)
      .where(eq(telemetry.userId, user.id))
      .orderBy(desc(telemetry.updatedAt))
      .limit(1);

    const gpsAge = dronePosition
      ? Date.now() - new Date(dronePosition.updatedAt).getTime()
      : Infinity;

    const fix =
      !user.isDemo && dronePosition &&
      gpsAge >= 0 &&
      gpsAge <= 45_000 &&
      typeof dronePosition.latitude === "number" &&
      typeof dronePosition.longitude === "number" &&
      Number.isFinite(dronePosition.latitude) &&
      Number.isFinite(dronePosition.longitude) &&
      Math.abs(dronePosition.latitude) <= 90 &&
      Math.abs(dronePosition.longitude) <= 180
        ? {
            latitude: dronePosition.latitude,
            longitude: dronePosition.longitude,
          }
        : null;
    // Camera detections belong to the currently logged-in farmer.
    // Do not write browser camera results into shared drone telemetry.
    let recorded = 0;
    if (record && known.length && savedCaptureId) {
      try {
        const saved = await db.transaction(async tx => {
          // Atomically claim this capture so simultaneous retries cannot create duplicate scans.
          const claimed = await tx.update(captures).set({ scansSaved: true })
            .where(and(eq(captures.id, savedCaptureId), eq(captures.userId, user.id), eq(captures.farmId, farm.id), eq(captures.scansSaved, false)))
            .returning({ id: captures.id });
          if (!claimed.length) return [];
          const inserted = await tx.insert(scans).values(
            known.map(detection => ({
              userId: user.id,
              farmId: farm.id,
              captureId: savedCaptureId || null,
              crop: detection.crop,
              status: detection.status,
              confidence: detection.confidence,
              disease: detection.disease || null,
              latitude: fix ? fix.latitude : null,
              longitude: fix ? fix.longitude : null,
              count: 1,
              source: "camera",
            }))
          ).returning({ id: scans.id });
          return inserted;
        });
        recorded = saved.length;
      } catch (error) {
        logDiagnostic("error", "storage", "scan_write_failed", { errorType: error instanceof Error ? error.name : "unknown", evidenceSaved: !!savedCaptureId });
        return Response.json({ connected: true, detections, recorded: 0, savedCaptureId, error: "The photo was saved, but its scan result could not be stored." }, { status: 500 });
      }
    }
    return Response.json({ connected: true, detections, recorded, savedCaptureId });
  } catch (e) { return apiError(e); }
}
