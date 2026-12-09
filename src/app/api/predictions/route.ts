import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/data/db";
import { predictionSnapshots, scans } from "@/data/db/schema";
import { getFarm } from "@/data/farms";
import { apiError, requireUser } from "@/lib/auth";
import { CROPS, type Scan } from "@/lib/types";
import { dateKey, predictionSeries } from "@/lib/analytics";

export const dynamic = "force-dynamic";
const VERSION = "weighted-linear-trend-14d-v2";
const DAY = 86_400_000;
const validDate = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T00:00:00Z`));

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const farm = await getFarm(user.id, new URL(request.url).searchParams.get("farmId") ?? undefined);
    const requested = Number(new URL(request.url).searchParams.get("days") || 90);
    const days = Number.isFinite(requested) ? Math.max(1, Math.min(365, Math.floor(requested))) : 90;
    const from = new Date(Date.now() - days * DAY).toISOString().slice(0, 10);
    const rows = await db.select().from(predictionSnapshots)
      .where(and(eq(predictionSnapshots.userId, user.id), eq(predictionSnapshots.farmId, farm.id), gte(predictionSnapshots.issueDate, from)))
      .orderBy(desc(predictionSnapshots.issueDate), predictionSnapshots.targetDate)
      .limit(3000);
    return Response.json({ predictions: rows }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return apiError(error); }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if (user.isDemo) return Response.json({ saved: 0, demo: true });
    const body = await request.json().catch(() => ({}));
    const farm = await getFarm(user.id, body.farmId);
    const issueDate = validDate(body.issueDate) ? body.issueDate : new Date().toISOString().slice(0, 10);
    if (!validDate(body.startDate)) return Response.json({ error: "Choose a valid forecast start date." }, { status: 400 });
    const horizonDays = Math.round((Date.parse(`${body.startDate}T00:00:00Z`) - Date.parse(`${issueDate}T00:00:00Z`)) / DAY);
    if (horizonDays < 1 || horizonDays > 30) return Response.json({ error: "Forecasts must start within the next 30 days." }, { status: 400 });
    const timeZone = typeof body.timeZone === "string" && body.timeZone.length <= 100 ? body.timeZone : "UTC";
    try { new Intl.DateTimeFormat("en", { timeZone }).format(); }
    catch { return Response.json({ error: "Choose a valid time zone." }, { status: 400 }); }
    const historical = await db.select().from(scans)
      .where(and(eq(scans.userId, user.id), eq(scans.farmId, farm.id), gte(scans.capturedAt, new Date(Date.now() - 365 * DAY))))
      .orderBy(desc(scans.capturedAt)).limit(20000);
    const historicalScans: Scan[] = historical.map(scan => ({
      ...scan,
      crop: scan.crop as Scan["crop"],
      status: scan.status as Scan["status"],
      capturedAt: scan.capturedAt.toISOString(),
    }));
    const points = predictionSeries(historicalScans, body.startDate, 30, timeZone);
    const forecastPoints = points.filter(point => point.prediction);
    const sampleStart = new Date(Date.parse(`${issueDate}T00:00:00Z`) - 13 * DAY).toISOString().slice(0, 10);
    const values = CROPS.flatMap(crop => {
      const cropKey = `${crop.id}-forecast` as const;
      const sampleDays = new Set(historicalScans
        .filter(scan => scan.crop === crop.id && scan.status !== "unknown")
        .map(scan => dateKey(scan.capturedAt, timeZone))
        .filter(day => day >= sampleStart && day <= issueDate)).size;
      return forecastPoints.flatMap(point => {
        const risk = point[cropKey];
        if (typeof risk !== "number") return [];
        return [{ userId: user.id, farmId: farm.id, crop: crop.id, issueDate, targetDate: point.date, risk, sampleDays, modelVersion: VERSION }];
      });
    });
    if (!values.length) return Response.json({ saved: 0, reason: "insufficient_history" });
    const saved = await db.insert(predictionSnapshots).values(values)
      .onConflictDoUpdate({
        target: [predictionSnapshots.farmId, predictionSnapshots.crop, predictionSnapshots.issueDate, predictionSnapshots.targetDate],
        set: { risk: sql`excluded.risk`, sampleDays: sql`excluded.sample_days`, generatedAt: new Date(), modelVersion: VERSION },
      }).returning({ id: predictionSnapshots.id });
    return Response.json({ saved: saved.length, issueDate, modelVersion: VERSION });
  } catch (error) { return apiError(error); }
}
