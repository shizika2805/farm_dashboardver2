import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/data/db";
import { users, settings } from "@/data/db/schema";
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
    const password = String(body.password || "");
    if (username.length > 40 || password.length > 128) return Response.json({ error: "Please check your username and password." }, { status: 400 });
    const key = username + ":" + (request.headers.get("x-forwarded-for") || "local");
    const attempt = attempts.get(key);
    if (attempt && attempt.until > Date.now() && attempt.count >= 12) return Response.json({ error: "Too many attempts. Please try again in 10 minutes." }, { status: 429 });
    if (attempts.size > 5000) for (const [k, v] of attempts) if (v.until < Date.now()) attempts.delete(k);
    if (body.action === "register") {
      const fullName = String(body.fullName || "").trim();
      const email = String(body.email || "").trim().toLowerCase();

      if (!/^[a-z0-9][a-z0-9 _-]{2,39}$/.test(username) ||
          fullName.length < 2 || fullName.length > 80 ||
          email.length > 254 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          password.length < 8) {
        return Response.json({ error: "Enter a valid farm name, full name, email address, and password of at least 8 characters." }, { status: 400 });
      }

      const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.username, username));
      if (existing) return Response.json({ error: "That farm name is already taken. Please choose another." }, { status: 409 });

      const [existingEmail] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
      if (existingEmail) return Response.json({ error: "That email is already linked to another farm account." }, { status: 409 });

      const recoveryCode = randomBytes(24).toString("base64url");

      const user = await db.transaction(async tx => {
        const [created] = await tx.insert(users).values({
          username,
          farmName: String(body.username).trim(),
          fullName,
          email,
          recoveryCodeHash: hashToken(recoveryCode),
          passwordHash: hashPassword(password)
        }).returning();

        await tx.insert(settings).values({ userId: created.id });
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
    const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1);
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      attempts.set(key, { count: attempt && attempt.until > Date.now() ? attempt.count + 1 : 1, until: Date.now() + 600000 });
      return Response.json({ error: "Your farm name or password is incorrect." }, { status: 401 });
    }
    attempts.delete(key); await logout(); await createSession(user.id);
    return Response.json({ user: safeUser(user) });
  } catch (e) { return apiError(e); }
}
