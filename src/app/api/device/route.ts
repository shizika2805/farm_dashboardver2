import { desc, eq } from "drizzle-orm";
import { db } from "@/data/db";
import { settings, scans, telemetry } from "@/data/db/schema";
import { getFarm } from "@/data/farms";
import { apiError, hashToken, requireUser } from "@/lib/auth";
import type { Detection } from "@/lib/types";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const user = await requireUser();
    // Demo accounts do not receive the real drone location.
    if (user.isDemo) {
      return Response.json(
        { telemetry: null },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    // One physical drone: all registered farmers read the same latest position.
    const [current] = await db
      .select()
      .from(telemetry)
      .orderBy(desc(telemetry.updatedAt))
      .limit(1);

    return Response.json(
      { telemetry: current || null },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (e) { return apiError(e); }
}
export async function POST(request: Request) {
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
    if (!token || token.length > 200) return Response.json({ error: "Device token required." }, { status: 401 });
    const [config] = await db.select().from(settings).where(eq(settings.deviceTokenHash, hashToken(token))).limit(1);
    if (!config) return Response.json({ error: "Invalid device token." }, { status: 401 });
    if (Number(request.headers.get("content-length") || 0) > 100000) return Response.json({ error: "Payload too large." }, { status: 413 });
    const body = await request.json();
    const farm = await getFarm(config.userId);
    if (!Array.isArray(body.detections) || body.detections.length > 100) return Response.json({ error: "Send an array of at most 100 detections." }, { status: 400 });
    const detections: Detection[] = [];
    for (const item of body.detections) {
      if (!["tomato", "chili", "bitter-gourd", "unknown"].includes(item.crop) || !["healthy", "wilting", "disease", "pest", "unknown"].includes(item.status) || !Number.isFinite(item.confidence) || item.confidence < 0 || item.confidence > 100 || !Array.isArray(item.box) || item.box.length !== 4 || !item.box.every((x: unknown) => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 1) || item.box[0] + item.box[2] > 1.001 || item.box[1] + item.box[3] > 1.001) return Response.json({ error: "Invalid detection. Use normalized [x,y,width,height] boxes and confidence 0–100." }, { status: 400 });
      const unknown = item.confidence < config.confidence || item.crop === "unknown";
      detections.push({ crop: unknown ? "unknown" : item.crop, status: unknown ? "unknown" : item.status, confidence: item.confidence, disease: typeof item.disease === "string" ? item.disease.slice(0, 100) : undefined, box: item.box });
    }
    const bounded = (value: unknown, min: number, max: number) => typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : null;
    const latitude = bounded(body.latitude, -90, 90); const longitude = bounded(body.longitude, -180, 180);
    const payload = { userId: config.userId, battery: bounded(body.battery, 0, 100), latitude, longitude, altitude: bounded(body.altitude, -500, 10000), speed: bounded(body.speed, 0, 200), detections, updatedAt: new Date() };
    await db.transaction(async tx => {
      await tx.insert(telemetry).values(payload).onConflictDoUpdate({ target: telemetry.userId, set: payload });
      const accepted = detections.filter(d => config.selectedCrop === "all" || d.crop === config.selectedCrop || d.crop === "unknown");
      if (accepted.length) await tx.insert(scans).values(accepted.map(d => ({ userId: config.userId, farmId: farm.id, crop: d.crop, status: d.status, confidence: d.confidence, disease: d.disease || null, latitude, longitude, count: 1, source: "device" })));
    });
    return Response.json({ ok: true, accepted: detections.length, selectedCrop: config.selectedCrop, confidence: config.confidence });
  } catch (e) { return apiError(e); }
}
