"use client";

import { useEffect, type Dispatch, type SetStateAction } from "react";
import type { FarmData, Page } from "@/lib/types";

export function useDeviceTelemetry(data: FarmData | null, setData: Dispatch<SetStateAction<FarmData | null>>, page: Page) {
  // Fresh detections from a paired Raspberry Pi, while a camera page is open.
  useEffect(() => {
    if (!data || data.user.isDemo || !["dashboard", "live", "field-map"].includes(page)) return;
    let disposed = false;
    let pending = false;
    const timer = setInterval(async () => {
      if (pending) return;
      pending = true;
      try {
        const response = await fetch("/api/device", { cache: "no-store" });
        if (response.ok) { const result = await response.json(); if (!disposed) setData(current => (current ? { ...current, telemetry: result.telemetry } : current)); }
      } catch { /* keep the last values; stale results are hidden automatically */ }
      finally { pending = false; }
    }, 2000);
    return () => { disposed = true; clearInterval(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.user.id, data?.user.isDemo, page]);
}
