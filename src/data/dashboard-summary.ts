import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/data/db";
import { scans } from "@/data/db/schema";

// Scan rows are classifications. A capture may have several distinct scan rows,
// so count each scan's recorded count once rather than counting linked photos.
export async function loadDashboardSummary(userId: string, days: number, farmId: string = userId) {
  const end = new Date();
  const start = new Date(end.getTime() - days * 86400000);
  const filter = and(eq(scans.userId, userId), eq(scans.farmId, farmId), gte(scans.capturedAt, start), lte(scans.capturedAt, end));
  const [groups, recent] = await Promise.all([
    db.select({ crop: scans.crop, status: scans.status, count: sql<string>`sum(${scans.count})` }).from(scans).where(filter).groupBy(scans.crop, scans.status),
    db.select().from(scans).where(filter).orderBy(desc(scans.capturedAt), desc(scans.id)).limit(5),
  ]);
  return { days, groups: groups.map(group => ({ ...group, count: Number(group.count) })), recent, checkedAt: end.toISOString() };
}
