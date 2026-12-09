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
