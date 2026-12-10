"use client";

import { useCallback, useRef, useState } from "react";
import type { FarmData } from "@/lib/types";

// Loads the farm from the server and keeps a copy for offline use.
export function useFarmData() {
  const [data, setData] = useState<FarmData | null>(null);
  const [error, setError] = useState("");
  const loading = useRef(false);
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
