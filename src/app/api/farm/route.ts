import { randomBytes } from "node:crypto";
import { and, desc, eq, gte } from "drizzle-orm";
import { db } from "@/data/db";
import { getFarm } from "@/data/farms";
import { loadDashboardSummary } from "@/data/dashboard-summary";
import { users, settings, scans, captures, telemetry, predictionSnapshots, farms } from "@/data/db/schema";
import { apiError, hashPassword, hashToken, requireUser, safeUser, verifyPassword } from "@/lib/auth";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const farm = await getFarm(user.id, new URL(request.url).searchParams.get("farmId") ?? undefined);
    const requestedDays = new URL(request.url).searchParams.get("dashboardDays");
    if (requestedDays !== null) {
      const days = Number(requestedDays);
      if (!Number.isInteger(days) || ![7, 30, 90].includes(days)) return Response.json({ error: "Choose a valid monitoring period." }, { status: 400 });
      return Response.json(await loadDashboardSummary(user.id, days, farm.id), { headers: { "Cache-Control": "no-store" } });
    }
    const predictionCutoff = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10);
    const [[config], rows, media, predictions, [drone]] = await Promise.all([
      db.select().from(settings).where(eq(settings.userId, user.id)),
      db.select().from(scans).where(and(eq(scans.userId, user.id), eq(scans.farmId, farm.id), gte(scans.capturedAt, new Date(Date.now() - 365 * 86400000)))).orderBy(desc(scans.capturedAt)).limit(20000),
      db.select({ id: captures.id, type: captures.type, isDemo: captures.isDemo, createdAt: captures.createdAt }).from(captures).where(and(eq(captures.userId, user.id), eq(captures.farmId, farm.id))).orderBy(desc(captures.createdAt)).limit(50),
      db.select().from(predictionSnapshots).where(and(eq(predictionSnapshots.userId, user.id), eq(predictionSnapshots.farmId, farm.id), gte(predictionSnapshots.issueDate, predictionCutoff))).orderBy(desc(predictionSnapshots.issueDate), predictionSnapshots.targetDate).limit(3000),
      db.select().from(telemetry).orderBy(desc(telemetry.updatedAt)).limit(1),
    ]);
    return Response.json({ user: { ...safeUser(user), farmId: farm.id, farmName: farm.name, farmLocation: farm.location, farmBoundary: farm.boundary, farmCrops: farm.crops }, settings: { streamUrl: process.env.PI_CAMERA_URL ? "/api/camera" : config.streamUrl, confidence: config.confidence, selectedCrop: config.selectedCrop, notifications: config.notifications, hasDeviceToken: !!config.deviceTokenHash }, scans: rows, captures: media, predictions, telemetry: user.isDemo ? null : drone || null, modelConnected: !!process.env.MODEL_SERVER_URL }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) { return apiError(e); }
}
export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    if (body.action === "device-token") {
      if (user.isDemo) return Response.json({ error: "Create a farm account to pair your Raspberry Pi." }, { status: 400 });
      const token = "vdt_" + randomBytes(32).toString("hex");
      await db.update(settings).set({ deviceTokenHash: hashToken(token) }).where(eq(settings.userId, user.id));
      return Response.json({ token });
    }
    if (body.action === "recovery-code") {
      if (user.isDemo) {
        return Response.json({ error: "Create a farm account first." }, { status: 400 });
      }

      const recoveryCode = randomBytes(24).toString("base64url");

      await db.update(users)
        .set({ recoveryCodeHash: hashToken(recoveryCode) })
        .where(eq(users.id, user.id));

      return Response.json({ recoveryCode });
    }

    if (body.action === "password") {
      if (user.isDemo || !user.passwordHash) return Response.json({ error: "Create an account to set a password." }, { status: 400 });
      if (typeof body.currentPassword !== "string" || body.currentPassword.length > 128 || !verifyPassword(body.currentPassword, user.passwordHash)) return Response.json({ error: "Your current password is incorrect." }, { status: 400 });
      if (typeof body.password !== "string" || body.password.length < 8 || body.password.length > 128) return Response.json({ error: "Use a password between 8 and 128 characters." }, { status: 400 });
      await db.update(users).set({ passwordHash: hashPassword(body.password) }).where(eq(users.id, user.id));
      return Response.json({ ok: true });
    }
    if (body.action === "profile") {
      const fullName = String(body.fullName || "").trim();
      const farmName = String(body.farmName || "").trim();
      const emailText = String(body.email ?? user.email ?? "").trim().toLowerCase();
      const email = emailText || null;

      if (fullName.length < 2 || fullName.length > 80 || farmName.length < 3 || farmName.length > 40) {
        return Response.json({ error: "Please enter a full name and farm name within the allowed lengths." }, { status: 400 });
      }

      if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
        return Response.json({ error: "Enter a valid recovery email address." }, { status: 400 });
      }

      if (email) {
        const [existingEmail] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
        if (existingEmail && existingEmail.id !== user.id) {
          return Response.json({ error: "That email is already linked to another farm account." }, { status: 409 });
        }
      }

      const currentFarm = await getFarm(user.id);
      await db.transaction(async tx => {
        await tx.update(users).set({ fullName, email, ...(currentFarm.id === user.id ? { farmName } : {}) }).where(eq(users.id, user.id));
        await tx.update(farms).set({ name: farmName }).where(and(eq(farms.id, currentFarm.id), eq(farms.userId, user.id)));
      });
      return Response.json({ ok: true });
    }
    const changes: Partial<typeof settings.$inferInsert> = {};
    if (body.streamUrl !== undefined) {
      const url = String(body.streamUrl).trim();
      if (url.length > 1000) return Response.json({ error: "Stream URL is too long." }, { status: 400 });
      if (url) { try { const parsed = new URL(url); if (!["https:", "http:"].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error(); } catch { return Response.json({ error: "Enter a valid HTTP(S) MJPEG stream URL without credentials." }, { status: 400 }); } }
      changes.streamUrl = url;
    }
    if (body.confidence !== undefined) { const n = Number(body.confidence); if (!Number.isInteger(n) || n < 10 || n > 99) return Response.json({ error: "Confidence must be between 10 and 99%." }, { status: 400 }); changes.confidence = n; }
    if (body.selectedCrop !== undefined) { if (!["all", "tomato", "chili", "bitter-gourd"].includes(body.selectedCrop)) return Response.json({ error: "Invalid crop selection." }, { status: 400 }); changes.selectedCrop = body.selectedCrop; }
    if (typeof body.notifications === "boolean") changes.notifications = body.notifications;
    if (!Object.keys(changes).length) return Response.json({ error: "No settings to update." }, { status: 400 });
    await db.update(settings).set(changes).where(eq(settings.userId, user.id));
    return Response.json({ ok: true });
  } catch (e) { return apiError(e); }
}
