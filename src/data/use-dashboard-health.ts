"use client";
import { useEffect, useState } from "react";

type Health = { database: string; model: string; camera: string; drone: { status: string } };
export function useDashboardHealth() {
  const [health, setHealth] = useState<Health | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function check() {
      try {
        const response = await fetch("/api/health", { cache: "no-store", signal: controller.signal });
        const body = await response.json();
        if (!body.components) throw new Error("No status");
        setHealth(body.components as Health); setFailed(false);
      } catch { if (!controller.signal.aborted) { setHealth(null); setFailed(true); } }
    }
    void check();
    const timer = setInterval(() => void check(), 30000);
    return () => { controller.abort(); clearInterval(timer); };
  }, []);
  return { health, failed };
}
