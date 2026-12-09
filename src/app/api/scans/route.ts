import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/data/db";
import { scans } from "@/data/db/schema";
import { getFarm } from "@/data/farms";
import { apiError, requireUser } from "@/lib/auth";
export const dynamic = "force-dynamic";

/** Delete scan records from Scan history. Only the signed-in user's own records can be deleted. */
export async function DELETE(request: Request) {
  try {
    const user = await requireUser();
    const farm = await getFarm(user.id);
    const body = await request.json().catch(() => ({}));
    const ids: unknown[] = Array.isArray(body.ids) ? body.ids : [];
    if (!ids.length || ids.length > 500 || !ids.every(id => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id))) {
      return Response.json({ error: "Choose 1 to 500 records to delete." }, { status: 400 });
    }
    const deleted = await db.delete(scans).where(and(eq(scans.userId, user.id), eq(scans.farmId, farm.id), inArray(scans.id, ids as string[]))).returning({ id: scans.id });
    return Response.json({ deleted: deleted.length });
  } catch (e) { return apiError(e); }
}
