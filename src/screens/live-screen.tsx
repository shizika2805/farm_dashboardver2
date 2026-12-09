"use client";

import { BatteryMedium } from "lucide-react";
import { filteredScans } from "@/lib/analytics";
import type { CropFilter, FarmData } from "@/lib/types";
import { CameraPanel } from "@/components/camera";
import { FarmMap } from "@/components/farm-map";

import type { DashboardLanguage } from "@/components/dashboard/dashboard-copy";

interface Props {
  data: FarmData;
  language: DashboardLanguage;
  changeCrop: (crop: CropFilter) => void;
  refresh: () => void;
  toast: (message: string, error?: boolean) => void;
  autoCapture: boolean;
}

export function LiveScreen({ data, language, changeCrop, refresh, toast, autoCapture }: Props) {
  const battery = data.telemetry?.battery ?? null;

  return (
    <div className="grid-2">
      <CameraPanel data={data} crop={data.settings.selectedCrop} onCropChange={changeCrop} onRefresh={refresh} toast={toast} autoCapture={autoCapture}/>
      <div className="stack">
        <section className="panel battery">
          <BatteryMedium size={30}/>
          <div><small>Drone battery{data.user.isDemo ? " (sample)" : ""}</small><strong>{battery === null ? "No data yet" : `${Math.round(battery)}%`}</strong></div>
          {battery !== null && <div className="progress" role="img" aria-label={`Battery ${Math.round(battery)} percent`}><span style={{ width: `${battery}%`, background: battery < 25 ? "#d9534a" : "#3c9a62" }}/></div>}
        </section>
        <div id="field-map"><FarmMap data={data} scans={filteredScans(data.scans, "all", 30)}/></div>
      </div>
    </div>
  );
}
