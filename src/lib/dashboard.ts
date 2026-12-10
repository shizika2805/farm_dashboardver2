import { CROPS, type Crop, type HealthStatus, type Scan } from "./types";

export type DashboardGroup = { crop: string; status: string; count: number };
export type DashboardSummary = { days: number; groups: DashboardGroup[]; recent: Scan[]; checkedAt: string };
export type DashboardCounts = Record<HealthStatus, number>;
export const DASHBOARD_STATUSES: HealthStatus[] = ["healthy", "wilting", "pest", "disease", "unknown"];

// Rows are already grouped by the database; each scan classification is counted once.
export function dashboardTotals(groups: DashboardGroup[]) {
  const crops = Object.fromEntries(CROPS.map(crop => [crop.id, { healthy: 0, wilting: 0, pest: 0, disease: 0, unknown: 0 }])) as Record<Crop, DashboardCounts>;
  let observations = 0;
  let attention = 0;
  let otherCrops = 0;
  for (const group of groups) {
    if (!Number.isFinite(group.count) || group.count < 0) continue;
    const status: HealthStatus = DASHBOARD_STATUSES.includes(group.status as HealthStatus) ? group.status as HealthStatus : "unknown";
    observations += group.count;
    if (["wilting", "pest", "disease"].includes(status)) attention += group.count;
    if (Object.hasOwn(crops, group.crop)) crops[group.crop as Crop][status] += group.count;
    else otherCrops += group.count;
  }
  return { crops, observations, attention, otherCrops };
}

// Offline fallback uses the limited, last-loaded scan list and may be incomplete.
export function summarizeCachedScans(scans: Scan[], days: number, now = Date.now()): DashboardSummary {
  const rows = scans.filter(scan => {
    const time = new Date(scan.capturedAt).getTime();
    return time >= now - days * 86400000 && time <= now;
  }).sort((a, b) => new Date(b.capturedAt).getTime() - new Date(a.capturedAt).getTime() || b.id.localeCompare(a.id));
  const groups = new Map<string, DashboardGroup>();
  for (const scan of rows) {
    const key = JSON.stringify([scan.crop, scan.status]);
    const group = groups.get(key) || { crop: scan.crop, status: scan.status, count: 0 };
    group.count += scan.count;
    groups.set(key, group);
  }
  return { days, groups: [...groups.values()], recent: rows.slice(0, 5), checkedAt: new Date(now).toISOString() };
}
