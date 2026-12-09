"use client";
import { useEffect, useState } from "react";

type Check = "checking" | "connected" | "unavailable";

// Check the Pi stream itself, not just the camera server's health endpoint.
// A complete, decodable JPEG is needed before we call the camera connected.
async function checkCamera(signal: AbortSignal): Promise<boolean> {
  const response = await fetch("/api/camera", { cache: "no-store", signal });
  if (!response.ok || !response.body) return false;
  const reader = response.body.getReader();
  let bytes = new Uint8Array(0);
  try {
    while (bytes.length < 2_000_000) {
      const part = await reader.read();
      if (part.done) return false;
      const joined = new Uint8Array(bytes.length + part.value.length);
      joined.set(bytes); joined.set(part.value, bytes.length); bytes = joined;
      const start = bytes.findIndex((value, i) => value === 0xff && bytes[i + 1] === 0xd8);
      if (start < 0) continue;
      for (let i = start + 2; i < bytes.length - 1; i++) {
        if (bytes[i] === 0xff && bytes[i + 1] === 0xd9) {
          if (typeof createImageBitmap !== "function") return false;
          const bitmap = await createImageBitmap(new Blob([bytes.slice(start, i + 2)], { type: "image/jpeg" }));
          const valid = bitmap.width > 0 && bitmap.height > 0;
          bitmap.close();
          return valid;
        }
      }
    }
    return false;
  } finally { void reader.cancel().catch(() => {}); }
}

export function useMonitoringChecks(streamUrl: string, isDemo: boolean): { camera: Check; gps: "checking" | "available" | "unavailable"; drone: Check; coordinatesSeen: boolean; recheck: () => void } {
  const [camera, setCamera] = useState<Check>("checking");
  const [coordinatesSeen, setCoordinatesSeen] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let stopped = false;
    const controller = new AbortController();
    async function timed<T>(operation: (signal: AbortSignal) => Promise<T>): Promise<T> {
      const request = new AbortController();
      const abort = () => request.abort();
      controller.signal.addEventListener("abort", abort, { once: true });
      const timeout = setTimeout(abort, 6000);
      try { return await operation(request.signal); }
      finally { clearTimeout(timeout); controller.signal.removeEventListener("abort", abort); }
    }
    async function check() {
      const cameraCheck = async () => {
        if (streamUrl !== "/api/camera" || isDemo) return false;
        return timed(checkCamera).catch(() => false);
      };
      const gpsCheck = async () => {
        if (isDemo) return false;
        try {
          return await timed(async signal => {
            const response = await fetch("/api/device", { cache: "no-store", signal });
            if (!response.ok) return false;
            const { telemetry } = await response.json();
            const age = Date.now() - Date.parse(telemetry?.updatedAt || "");
            return age >= 0 && age <= 45000 && Number.isFinite(telemetry?.latitude) && Number.isFinite(telemetry?.longitude) && Math.abs(telemetry.latitude) <= 90 && Math.abs(telemetry.longitude) <= 180;
          });
        } catch { return false; }
      };
      const [cameraConnected, seen] = await Promise.all([cameraCheck(), gpsCheck()]);
      if (!stopped) { setCamera(cameraConnected ? "connected" : "unavailable"); setCoordinatesSeen(seen); }
    }
    void check();
    const timer = setInterval(() => void check(), 15000);
    return () => { stopped = true; controller.abort(); clearInterval(timer); };
  }, [streamUrl, isDemo, retry]);
  // The current telemetry does not provide a current fix timestamp or a direct drone-link signal.
  // Never infer either from recent Pi updates, and never use demo telemetry as a real check.
  return { camera, gps: "unavailable" as const, drone: "unavailable" as const, coordinatesSeen, recheck: () => { setCamera("checking"); setRetry(value => value + 1); } };
}
