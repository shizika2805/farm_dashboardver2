import { cookies } from "next/headers";
import { randomBytes, createHash, scryptSync, timingSafeEqual } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/data/db";
import { users, sessions, settings, scans, telemetry, farms } from "@/data/db/schema";
import { demoScans, DEMO_BOXES } from "./demo";
import { logDiagnostic } from "./logger";
export function hashToken(token: string) { return createHash("sha256").update(token).digest("hex"); }
export function hashPassword(password: string) { const salt = randomBytes(16).toString("hex"); return salt + ":" + scryptSync(password, salt, 64).toString("hex"); }
export function verifyPassword(password: string, hash: string) {
  const [salt, key] = hash.split(":");
  if (!salt || !key) return false;
  const expected = Buffer.from(key, "hex");
  const actual = scryptSync(password, salt, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 30 * 86400000);
  await db.insert(sessions).values({ userId, tokenHash: hashToken(token), expiresAt });
  (await cookies()).set("look-updrone-session", token, { httpOnly: true, secure: false, sameSite: "lax", path: "/", expires: expiresAt });
}
export async function getUser() {
  const token = (await cookies()).get("look-updrone-session")?.value;
  if (token) {
    const [row] = await db.select({ user: users }).from(sessions).innerJoin(users, eq(sessions.userId, users.id)).where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date()))).limit(1);
    if (row?.user) return row.user;
  }
  // Only the explicitly configured local preview may use a demo user without a cookie.
  // Normal deployments require a session; the production preview must explicitly opt in.
  const previewId = process.env.NODE_ENV === "development" || process.env.ARENA_PREVIEW_ALLOW_DEMO === "1" ? process.env.ARENA_PREVIEW_DEMO_ID : undefined;
  if (!previewId || !/^[0-9a-f-]{36}$/i.test(previewId)) return null;
  const [demo] = await db.select().from(users).where(and(eq(users.id, previewId), eq(users.isDemo, true))).limit(1);
  return demo || null;
}
export async function createDemoUser() {
  const user = await db.transaction(async tx => {
    const [user] = await tx.insert(users).values({ username: "demo-" + randomBytes(8).toString("hex"), farmName: "Green Valley Farm", fullName: "Alex Morgan", isDemo: true }).returning();
    await tx.insert(farms).values({ id: user.id, userId: user.id, name: user.farmName });
    await tx.insert(settings).values({ userId: user.id, selectedFarmId: user.id });
    await tx.insert(scans).values(demoScans(user.id).map(scan => ({ ...scan, farmId: user.id })));
    await tx.insert(telemetry).values({ userId: user.id, battery: 83, latitude: 14.1681, longitude: 121.2441, altitude: 12.4, speed: 2.1, detections: DEMO_BOXES });
    return user;
  });
  await createSession(user.id);
  return user;
}
export async function requireUser() { const user = await getUser(); if (!user) throw new Error("UNAUTHORIZED"); return user; }
export function safeUser(user: typeof users.$inferSelect) { return { id: user.id, username: user.username, farmName: user.farmName, fullName: user.fullName, email: user.email, isDemo: user.isDemo, setupComplete: user.setupComplete, farmLocation: user.farmLocation, farmBoundary: user.farmBoundary, farmCrops: user.farmCrops }; }
export async function logout() {
  const jar = await cookies();
  const token = jar.get("look-updrone-session")?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  jar.delete("look-updrone-session");
}
export function apiError(error: unknown) {
  if (error instanceof Error && error.message === "INVALID_FARM") return Response.json({ error: "Farm not found." }, { status: 404 });
  if (error instanceof Error && error.message === "UNAUTHORIZED") return Response.json({ error: "Please sign in to continue." }, { status: 401 });
  logDiagnostic("error", "api", "request_failed", { errorType: error instanceof Error ? error.name : "unknown" });
  return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}
