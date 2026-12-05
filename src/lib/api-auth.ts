import { eq } from "drizzle-orm";
import { db } from "@/data/db";
import { settings, users } from "@/data/db/schema";
import { getUser, hashToken } from "./auth";

/** Accepts a signed-in browser session, or the farm's access token as `Authorization: Bearer <token>` (for scripts). */
export async function requireUserOrDevice(request: Request) {
  const header = request.headers.get("authorization") || "";
  if (header.startsWith("Bearer ")) {
    const token = header.slice(7).trim();
    if (!token || token.length > 200) throw new Error("UNAUTHORIZED");
    const [row] = await db.select({ user: users }).from(settings).innerJoin(users, eq(settings.userId, users.id)).where(eq(settings.deviceTokenHash, hashToken(token))).limit(1);
    if (!row) throw new Error("UNAUTHORIZED");
    return row.user;
  }
  const user = await getUser();
  if (!user) throw new Error("UNAUTHORIZED");
  return user;
}
