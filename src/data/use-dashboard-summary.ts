"use client";
import { useEffect, useState } from "react";
import { summarizeCachedScans, type DashboardSummary } from "@/lib/dashboard";
import type { Scan } from "@/lib/types";

export function useDashboardSummary(days: number, userId: string, farmId: string, updatedScans: Scan[]) {
  const [result, setResult] = useState<{ key: string; data: DashboardSummary | null; error: boolean }>({ key: "", data: null, error: false });
  const [retryCount, setRetryCount] = useState(0);
  const key = `${userId}:${farmId}:${days}:${retryCount}`;
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/farm?dashboardDays=${days}&farmId=${encodeURIComponent(farmId)}`, { cache: "no-store", signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error("Dashboard summary unavailable");
      const data = await response.json() as DashboardSummary;
      if (!controller.signal.aborted) {
        setResult({ key, data, error: false });
        try { localStorage.setItem(`lookupdrone-dashboard:${userId}:${farmId}:${days}`, JSON.stringify(data)); } catch { /* optional offline cache */ }
      }
    }).catch(() => {
      if (!controller.signal.aborted) {
        let data: DashboardSummary | null = null;
        try {
          const cached = localStorage.getItem(`lookupdrone-dashboard:${userId}:${farmId}:${days}`);
          if (cached) {
            const restored = JSON.parse(cached) as DashboardSummary;
            if (restored.days === days && Array.isArray(restored.groups) && Array.isArray(restored.recent)) data = restored;
          }
        } catch { /* no usable cached summary */ }
        setResult(previous => ({ key, data: data ?? (previous.key.startsWith(`${userId}:${farmId}:`) && previous.data?.days === days ? previous.data : summarizeCachedScans(updatedScans, days)), error: true }));
      }
    });
    return () => controller.abort();
  }, [days, userId, farmId, updatedScans, key]);
  return { data: result.key.startsWith(`${userId}:${farmId}:`) ? result.data : null, error: result.key === key && result.error, loading: result.key !== key, retry: () => setRetryCount(value => value + 1) };
}
