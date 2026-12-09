import { randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/data/db";
import { users, sessions, passwordResetTokens } from "@/data/db/schema";
import { hashPassword, hashToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

const attempts = new Map<string, { count: number; until: number }>();
const genericMessage = "If an account matches that email, a password-reset link will be sent.";

function rateLimit(request: Request, action: string, max: number) {
  const ip = (request.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
  const key = `${action}:${ip}`;
  const current = attempts.get(key);
  const now = Date.now();

  if (current && current.until > now && current.count >= max) return false;

  attempts.set(key, {
    count: current && current.until > now ? current.count + 1 : 1,
    until: now + 10 * 60 * 1000,
  });

  if (attempts.size > 2000) {
    for (const [k, v] of attempts) if (v.until < now) attempts.delete(k);
  }
  return true;
}

export async function POST(request: Request) {
  try {
    if (!request.headers.get("content-type")?.includes("application/json")) {
      return Response.json({ error: "JSON is required." }, { status: 415 });
    }

    const body = await request.json();
    const action = String(body.action || "");
    const password = String(body.password || "");

    if (action === "email-request") {
      if (!rateLimit(request, action, 5)) {
        return Response.json({ error: "Too many requests. Try again in 10 minutes." }, { status: 429 });
      }

      const email = String(body.email || "").trim().toLowerCase();
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return Response.json({ error: "Enter a valid email address." }, { status: 400 });
      }

      const apiKey = process.env.RESEND_API_KEY;
      const from = process.env.RESEND_FROM;
      if (!apiKey || !from) {
        return Response.json({
          error: "Email recovery is not configured yet. Use your offline recovery code or contact the system administrator."
        }, { status: 503 });
      }

      const [user] = await db.select({ id: users.id, email: users.email })
        .from(users).where(eq(users.email, email)).limit(1);

      if (!user) return Response.json({ ok: true, message: genericMessage });

      await db.delete(passwordResetTokens)
        .where(eq(passwordResetTokens.userId, user.id));

      const token = randomBytes(32).toString("hex");
      await db.insert(passwordResetTokens).values({
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      });

      const origin = (process.env.APP_URL || new URL(request.url).origin).replace(/\/+$/, "");
      const resetUrl = `${origin}/login?mode=reset&token=${token}`;

      const mail = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [email],
          subject: "Reset your LookUpDrone password",
          text: `Use this link within 30 minutes to reset your password: ${resetUrl}. If you did not request this, ignore this email.`,
          html: `<p>We received a request to reset your LookUpDrone password.</p><p><a href="${resetUrl}">Reset your password</a></p><p>This link expires in 30 minutes and can only be used once.</p><p>If you did not request this, ignore this email.</p>`,
        }),
      });

      if (!mail.ok) {
        console.error("Password reset email failed:", mail.status, (await mail.text()).slice(0, 300));
        await db.delete(passwordResetTokens)
          .where(eq(passwordResetTokens.userId, user.id));
        return Response.json({ error: "Could not send the reset email. Check your email service configuration." }, { status: 502 });
      }

      return Response.json({ ok: true, message: genericMessage });
    }

    if (action === "email-reset") {
      if (!rateLimit(request, action, 10)) {
        return Response.json({ error: "Too many reset attempts. Try again later." }, { status: 429 });
      }

      const token = String(body.token || "");
      if (!/^[a-f0-9]{64}$/i.test(token) || password.length < 8 || password.length > 128) {
        return Response.json({ error: "The reset link is invalid or expired." }, { status: 400 });
      }

      const consumed = await db.transaction(async tx => {
        const [row] = await tx.delete(passwordResetTokens)
          .where(and(
            eq(passwordResetTokens.tokenHash, hashToken(token)),
            gt(passwordResetTokens.expiresAt, new Date())
          ))
          .returning({ userId: passwordResetTokens.userId });

        if (!row) return false;

        await tx.update(users)
          .set({ passwordHash: hashPassword(password) })
          .where(eq(users.id, row.userId));

        await tx.delete(sessions).where(eq(sessions.userId, row.userId));
        await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, row.userId));
        return true;
      });

      if (!consumed) {
        return Response.json({ error: "The reset link is invalid, expired, or already used." }, { status: 400 });
      }

      return Response.json({ ok: true });
    }

    if (action === "offline-reset") {
      if (!rateLimit(request, action, 10)) {
        return Response.json({ error: "Too many attempts. Try again in 10 minutes." }, { status: 429 });
      }

      const identifier = String(body.identifier || body.username || "").trim().toLowerCase();
      const isEmail = identifier.includes("@");
      const code = String(body.recoveryCode || "").trim();
      if (
        !(isEmail ? identifier.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier) : /^[a-z0-9][a-z0-9 _-]{2,39}$/.test(identifier)) ||
        !/^[A-Za-z0-9_-]{32}$/.test(code) ||
        password.length < 8 || password.length > 128
      ) {
        return Response.json({ error: "Check your email or existing username, recovery code, and new password." }, { status: 400 });
      }

      const consumed = await db.transaction(async tx => {
        const [row] = await tx.update(users)
          .set({
            passwordHash: hashPassword(password),
            recoveryCodeHash: null,
          })
          .where(and(
            isEmail ? eq(users.email, identifier) : eq(users.username, identifier),
            eq(users.recoveryCodeHash, hashToken(code))
          ))
          .returning({ id: users.id });

        if (!row) return false;

        await tx.delete(sessions).where(eq(sessions.userId, row.id));
        await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, row.id));
        return true;
      });

      if (!consumed) {
        return Response.json({ error: "The email, username, or recovery code is incorrect, expired, or already used." }, { status: 400 });
      }

      return Response.json({ ok: true });
    }

    return Response.json({ error: "Unknown recovery action." }, { status: 400 });
  } catch (error) {
    console.error("Password recovery error:", error);
    return Response.json({ error: "Password recovery failed. Please try again." }, { status: 500 });
  }
}
