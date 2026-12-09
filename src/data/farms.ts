import { and, eq } from "drizzle-orm";
import { db } from "@/data/db";
import { farms, settings } from "@/data/db/schema";

/** Always check ownership, including when an offline upload specifies its original farm. */
export async function getFarm(userId: string, requestedId?: unknown) {
  if (requestedId !== undefined && (typeof requestedId !== "string" || !/^[0-9a-f-]{36}$/i.test(requestedId))) throw new Error("INVALID_FARM");
  const [config] = await db.select({ selectedFarmId: settings.selectedFarmId }).from(settings).where(eq(settings.userId, userId));
  const farmId = (requestedId as string | undefined) || config?.selectedFarmId || userId;
  const [farm] = await db.select().from(farms).where(and(eq(farms.id, farmId), eq(farms.userId, userId))).limit(1);
  if (!farm) throw new Error("INVALID_FARM");
  return farm;
}
