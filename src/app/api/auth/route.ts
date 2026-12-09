import { randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db } from "@/data/db";
import { users, settings, farms } from "@/data/db/schema";
import { selectLoginMatch, validateRegistration } from "@/lib/account-input";
import { apiError, createDemoUser, createSession, getUser, hashPassword, hashToken, logout, safeUser, verifyPassword } from "@/lib/auth";
export const dynamic = "force-dynamic";
const attempts = new Map<string, { count: number; until: number }>();
export async function GET() { try { const user = await getUser(); return Response.json({ user: user ? safeUser(user) : null }); } catch (e) { return apiError(e); } }
export async function POST(request: Request) {
  try {
    if (!request.headers.get("content-type")?.includes("application/json")) return Response.json({ error: "JSON is required." }, { status: 415 });
    const body = await request.json();
    if (body.action === "logout") { await logout(); return Response.json({ ok: true }); }
    if (body.action === "demo") { await logout(); const user = await createDemoUser(); return Response.json({ user: safeUser(user) }); }
    const username = String(body.username || "").trim().toLowerCase();
    const email = String(body.email || "").trim().toLowerCase();
    const identifier = String(body.identifier || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (username.length > 40 || email.length > 254 || identifier.length > 254 || password.length > 128) return Response.json({ error: "Please check your details." }, { status: 400 });
    const key = (body.action === "login" ? identifier || email || username : email) + ":" + (request.headers.get("x-forwarded-for") || "local");
    const attempt = attempts.get(key);
    if (attempt && attempt.until > Date.now() && attempt.count >= 12) return Response.json({ error: "Too many attempts. Please try again in 10 minutes." }, { status: 429 });
    if (attempts.size > 5000) for (const [k, v] of attempts) if (v.until < Date.now()) attempts.delete(k);
    if (body.action === "register") {
      const fullName = String(body.fullName || "").trim();
      const validationError = validateRegistration(fullName, email, password, String(body.confirmPassword || ""));
      if (validationError) return Response.json({ error: validationError }, { status: 400 });

      const [existingEmail] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
      if (existingEmail) return Response.json({ error: "That email is already linked to another farm account." }, { status: 409 });

      const recoveryCode = randomBytes(24).toString("base64url");
      const internalUsername = `farmer-${randomBytes(16).toString("hex")}`;

      const user = await db.transaction(async tx => {
        const [created] = await tx.insert(users).values({
          username: internalUsername,
          farmName: "My farm",
          fullName,
          setupComplete: false,
          email,
          recoveryCodeHash: hashToken(recoveryCode),
          passwordHash: hashPassword(password)
        }).returning();

        await tx.insert(farms).values({ id: created.id, userId: created.id, name: created.farmName });
        await tx.insert(settings).values({ userId: created.id, selectedFarmId: created.id });
        return created;
      });

      await logout();
      await createSession(user.id);

      return Response.json({
        user: safeUser(user),
        recoveryCode
      }, { status: 201 });
    }
    if (body.action !== "login") return Response.json({ error: "Unknown action." }, { status: 400 });
    // Names are not unique. Authenticate only if the password identifies one account;
    // when a name is shared, the email address is the reliable alternative.
    const candidates = identifier
      ? await db.select().from(users).where(identifier.includes("@") ? eq(users.email, identifier) : sql`lower(trim(${users.fullName})) = ${identifier}`).limit(21)
      : await db.select().from(users).where(email ? eq(users.email, email) : eq(users.username, username)).limit(1);
    const user = selectLoginMatch(candidates, password, verifyPassword);
    if (!user) {
      attempts.set(key, { count: attempt && attempt.until > Date.now() ? attempt.count + 1 : 1, until: Date.now() + 600000 });
      return Response.json({ error: "Check your email or name and password. If your name is shared, use your email." }, { status: 401 });
    }
    attempts.delete(key); await logout(); await createSession(user.id);
    return Response.json({ user: safeUser(user) });
  } catch (e) { return apiError(e); }
}
