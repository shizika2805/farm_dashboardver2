import { desc, eq } from "drizzle-orm";
import { db } from "@/data/db";
import { telemetry, users } from "@/data/db/schema";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";
const timeout = (ms: number) => AbortSignal.timeout(ms);

async function modelStatus() {
  const endpoint = process.env.MODEL_SERVER_URL;
  if (!endpoint) return "not_configured";
  try {
    const health = new URL(endpoint);
    health.pathname = health.pathname.replace(/\/[^/]*\/?$/, "/health") || "/health";
    health.search = "";
    const headers: Record<string, string> = {};
    if (process.env.MODEL_SERVER_TOKEN) headers.Authorization = `Bearer ${process.env.MODEL_SERVER_TOKEN}`;
    const response = await fetch(health, { headers, cache: "no-store", signal: timeout(2500) });
    return response.ok ? "connected" : "unavailable";
  } catch { return "unavailable"; }
}

async function cameraStatus() {
  const source = process.env.PI_CAMERA_URL;
  if (!source) return "not_configured";
  try {
    const healthUrl = new URL(source);
    healthUrl.pathname = healthUrl.pathname.replace(/\/[^/]*\/?$/, "/health") || "/health";
    healthUrl.search = "";
    const headers: Record<string, string> = {};
    if (process.env.PI_CAMERA_SESSION_URL) {
      const sessionHeaders: Record<string, string> = {};
      if (process.env.PI_CAMERA_TOKEN) sessionHeaders["X-Control-Token"] = process.env.PI_CAMERA_TOKEN;
      const session = await fetch(process.env.PI_CAMERA_SESSION_URL, { method: "POST", headers: sessionHeaders, cache: "no-store", signal: timeout(2000) });
      if (!session.ok) return "unavailable";
      const cookies = (session.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie?.() ?? [session.headers.get("set-cookie") || ""];
      const value = cookies.map(cookie => /(?:^|[,;\s])video_session=([^;,\s]+)/.exec(cookie)?.[1]).find(Boolean);
      if (value) headers.Cookie = `video_session=${value}`;
    }
    const response = await fetch(healthUrl, { headers, cache: "no-store", signal: timeout(2500) });
    if (response.ok) return "connected";
    return response.status === 404 || response.status === 405 ? "configured" : "unavailable";
  } catch { return "unavailable"; }
}

export async function GET() {
  const checkedAt = new Date().toISOString();
  let database = "connected";
  let drone: { status: string; lastSeen: string | null; ageSeconds: number | null } = { status: "no_data", lastSeen: null, ageSeconds: null };
  try {
    await db.execute(sql`select 1`);
    const [latest] = await db.select({ updatedAt: telemetry.updatedAt }).from(telemetry)
      .innerJoin(users, eq(telemetry.userId, users.id))
      .where(eq(users.isDemo, false))
      .orderBy(desc(telemetry.updatedAt)).limit(1);
    if (latest) {
      const ageSeconds = Math.max(0, Math.round((Date.now() - new Date(latest.updatedAt).getTime()) / 1000));
      drone = { status: ageSeconds <= 45 ? "connected" : "stale", lastSeen: latest.updatedAt.toISOString(), ageSeconds };
    }
  } catch {
    database = "unavailable";
    drone = { status: "unavailable", lastSeen: null, ageSeconds: null };
  }
  const [model, camera] = await Promise.all([modelStatus(), cameraStatus()]);
  const components = {
    database,
    model,
    camera,
    drone,
  };
  return Response.json({ ok: database === "connected", checkedAt, components }, {
    status: database === "connected" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
