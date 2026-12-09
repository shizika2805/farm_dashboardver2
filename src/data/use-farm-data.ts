"use client";

import { useCallback, useRef, useState } from "react";
import { DAY, dateKey, forecastSummary } from "@/lib/analytics";
import type { FarmData } from "@/lib/types";

// Loads the farm from the server, keeps a copy for offline use, and saves the 7-day outlook once a day.
export function useFarmData() {
  const [data, setData] = useState<FarmData | null>(null);
  const [error, setError] = useState("");
  const loading = useRef(false);
  const forecastPersisting = useRef(false);
  const forecastAttemptedAt = useRef(0);
  const refreshQueued = useRef(false);

  const refresh = useCallback(async () => {
    if (loading.current) { refreshQueued.current = true; return; }
    loading.current = true;
    try {
      const response = await fetch("/api/farm", { cache: "no-store" });
      if (response.status === 401) { window.location.href = "/login"; return; }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (result.user?.setupComplete === false) { window.location.href = "/setup"; return; }
      setData(result);
      setError("");
      try { localStorage.setItem("lookupdrone-last-farm", JSON.stringify(result)); } catch { /* storage may be disabled or full */ }
      if (!result.user.isDemo && navigator.onLine) {
        const issueDate = dateKey(new Date());
        const forecastStart = dateKey(new Date(Date.now() + DAY));
        const key = `lookupdrone-prediction-snapshot:${result.user.id}:${result.user.farmId}`;
        let marker: string[] = [];
        try { marker = localStorage.getItem(key)?.split("|") || []; } catch { /* server snapshotting still works when browser storage is blocked */ }
        const recentAttempt = Date.now() - forecastAttemptedAt.current < 300000 || (marker[0] === issueDate && (marker[1] === "saved" || Date.now() - Number(marker[2]) < 300000));
        if (!recentAttempt && !forecastPersisting.current && forecastSummary(result.scans, forecastStart)) {
          forecastPersisting.current = true;
          forecastAttemptedAt.current = Date.now();
          try { localStorage.setItem(key, `${issueDate}|pending|${Date.now()}`); } catch { /* the in-memory lock still avoids duplicates during this page session */ }
          void fetch("/api/predictions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ farmId: result.user.farmId, issueDate, startDate: forecastStart, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
          }).then(async response => {
            const snapshot = await response.json().catch(() => ({}));
            if (response.ok && snapshot.saved > 0) { try { localStorage.setItem(key, `${issueDate}|saved|${Date.now()}`); } catch { /* optional duplicate-suppression marker */ } }
          }).catch(() => {}).finally(() => { forecastPersisting.current = false; });
        }
      }
    } catch (e) {
      let restored = false;
      try {
        const cached = localStorage.getItem("lookupdrone-last-farm");
        if (cached) { setData(JSON.parse(cached) as FarmData); restored = true; }
      } catch { /* ignore an invalid or unavailable local cache */ }
      setError(restored
        ? "Connection unavailable. Showing the last farm data loaded on this device; it may be out of date."
        : e instanceof Error && e.message ? e.message : "We could not load your farm. Please try again.");
    }
    finally {
      loading.current = false;
      if (refreshQueued.current) {
        refreshQueued.current = false;
        void refresh();
      }
    }
  }, []);

  return { data, setData, error, refresh };
}
