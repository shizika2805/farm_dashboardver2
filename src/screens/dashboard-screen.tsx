"use client";

import { useMemo, type ReactNode } from "react";
import { ArrowRight, Leaf, ScanLine, Video } from "lucide-react";
import { CROPS, cropName, type CropFilter, type FarmData, type Page, type Scan } from "@/lib/types";
import { shortDate } from "@/lib/short-date";
import { CropIcon } from "@/components/ui";
import { CameraPanel } from "@/components/camera";
import { Findings } from "@/components/findings";

interface Props {
  data: FarmData;
  week: Scan[];
  findings: Scan[];
  alert: ReactNode;
  navigate: (page: Page) => void;
  changeCrop: (crop: CropFilter) => void;
  refresh: () => void;
  toast: (message: string, error?: boolean) => void;
}

export function DashboardScreen({ data, week, findings, alert, navigate, changeCrop, refresh, toast }: Props) {
  const cropOverview = useMemo(() => CROPS.map(crop => {
    const rows = week.filter(scan => scan.crop === crop.id);
    const latest = rows[0] || null;
    const hasFlag = rows.some(scan => scan.status === "disease" || scan.status === "pest" || scan.status === "wilting");
    const hasUnclear = rows.some(scan => scan.status === "unknown");
    const state = !rows.length ? "Not checked" : hasFlag ? "Check this crop" : hasUnclear ? "Scan again" : "No issue seen";
    const tone = hasFlag ? "needs-check" : hasUnclear ? "unclear" : rows.length ? "looks-ok" : "not-checked";
    return { crop, latest, state, tone };
  }), [week]);

  return (
    <>
      <section className="field-check-card">
        <div className="field-check-icon"><ScanLine size={25}/></div>
        <div className="field-check-copy">
          <span className="field-check-eyebrow">TODAY’S CROP CHECK</span>
          <h2>Check a crop</h2>
          <p>Choose a crop. Keep one leaf clear in the drone camera view. Save the result.</p>
          <span className="field-check-crop">{data.settings.selectedCrop === "all" ? "Choose a crop before scanning" : `${cropName(data.settings.selectedCrop)} · ${CROPS.find(c => c.id === data.settings.selectedCrop)?.local || ""}`}</span>
        </div>
        <button className="button button-primary field-check-button" onClick={() => navigate("live")}><Video size={17}/>Start check<ArrowRight size={16}/></button>
      </section>
      <section className="panel dashboard-monitoring">
        <div className="panel-heading">
          <div><div className="heading-with-icon"><Leaf size={20}/><h2>Crop monitoring</h2></div><p>Your crop checks from the last 7 days.</p></div>
          <div className="dashboard-monitoring-actions"><button className="text-button" onClick={() => navigate("health")}>View crop health<ArrowRight size={15}/></button></div>
        </div>
        <div className="home-crop-list">
          {cropOverview.map(({ crop, latest, state, tone }) => (
            <div className="home-crop-row" key={crop.id}>
              <CropIcon crop={crop.id} size={28}/>
              <div className="home-crop-detail">
                <strong>{crop.name}<small>{crop.local}</small></strong>
                <span>{latest ? `Last checked ${shortDate(latest.capturedAt)}` : "No checks in the last 7 days"}</span>
              </div>
              <span className={`home-crop-state ${tone}`}>{state}</span>
            </div>
          ))}
        </div>
        <p className="dashboard-data-note">“No issue seen” means no problem appeared in the saved checks. Keep checking your crops.</p>
      </section>
      <CameraPanel data={data} crop={data.settings.selectedCrop} onCropChange={changeCrop} onOpen={() => navigate("live")} onRefresh={refresh} toast={toast} compact/>
      <section className="panel">
        <div className="panel-heading"><div className="heading-with-icon"><ScanLine size={20}/><h2>Problems to check</h2></div><button className="text-button" onClick={() => navigate("health")}>Crop health<ArrowRight size={15}/></button></div>
        <Findings items={findings} demo={data.user.isDemo}/>
      </section>
      {alert}
    </>
  );
}
