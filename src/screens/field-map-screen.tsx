"use client";

import { ArrowLeft } from "lucide-react";
import { FarmMap } from "@/components/farm-map";
import { filteredScans } from "@/lib/analytics";
import type { FarmData, Scan } from "@/lib/types";

export function FieldMapScreen({ data, scanId, scan, onBack }: { data: FarmData; scanId: string | null; scan?: Scan; onBack: () => void }) {
  const located = scan && typeof scan.latitude === "number" && Number.isFinite(scan.latitude) && Math.abs(scan.latitude) <= 90 && typeof scan.longitude === "number" && Number.isFinite(scan.longitude) && Math.abs(scan.longitude) <= 180;
  return <div className="stack">
    {scanId && <div><button type="button" className="button" onClick={onBack}><ArrowLeft size={16}/>Back To History</button></div>}
    {!scanId || located ? <FarmMap key={scanId ?? "overview"} data={data} scans={filteredScans(data.scans, "all", 30)} focusScan={scan}/> : <div className="panel" role="status" style={{ padding: 20 }}>This scan or its coordinates are no longer available.</div>}
  </div>;
}
