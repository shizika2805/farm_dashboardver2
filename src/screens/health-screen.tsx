"use client";

import { ScanLine, ShieldCheck } from "lucide-react";
import { filteredScans, riskLevel, summarize } from "@/lib/analytics";
import { CROPS, type CropFilter, type FarmData, type Scan } from "@/lib/types";
import { CropIcon, RiskBadge } from "@/components/ui";
import { ChartLegend, HealthChart } from "@/components/charts";
import { Findings } from "@/components/findings";

interface Props {
  data: FarmData;
  findings: Scan[];
  days: number;
  setDays: (days: number) => void;
  focus: CropFilter;
  setFocus: (crop: CropFilter) => void;
}

export function HealthScreen({ data, findings, days, setDays, focus, setFocus }: Props) {
  return (
    <>
      <div className="toolbar">
        <p>Tap a crop to show only that crop in the chart.</p>
        <select className="plain-select" aria-label="Time range" value={days} onChange={event => setDays(Number(event.target.value))}>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>
      <div className="grid-3">
        {CROPS.map(c => {
          const summary = summarize(filteredScans(data.scans, c.id, days));
          return (
            <button key={c.id} className={`panel crop-card ${focus === c.id ? "selected" : ""}`} onClick={() => setFocus(focus === c.id ? "all" : c.id)} aria-pressed={focus === c.id}>
              <span className="crop-card-top"><CropIcon crop={c.id} size={36}/><span><span className="crop-title">{c.name}</span><span className="crop-local">{c.local}</span></span></span>
              <span className="crop-score">{summary.total ? `${summary.health}%` : "—"}<small>healthy</small></span>
              <span className="progress"><span style={{ width: `${summary.health}%`, background: c.color }}/></span>
              <span className="crop-card-foot"><span>{summary.total.toLocaleString()} scans</span>{summary.total ? <RiskBadge risk={riskLevel(100 - summary.health)}/> : <span className="badge badge-neutral">No scans yet</span>}</span>
            </button>
          );
        })}
      </div>
      <section className="panel">
        <div className="panel-heading"><div><h2>Health over time</h2><p>Share of healthy scans each day. Higher is better.</p></div><ChartLegend/></div>
        <div className="panel-body"><HealthChart scans={data.scans} days={days} crop={focus} large/></div>
      </section>
      <section className="panel">
        <div className="panel-heading"><div><h2>Risk levels</h2><p>Based on the share of scans that are not healthy (wilting, disease, or pest).</p></div></div>
        <div className="threshold-grid">
          <div className="threshold low"><span>Low risk</span><strong>0–10%</strong><p>Normal. Keep up your regular checks.</p></div>
          <div className="threshold moderate"><span>Moderate risk</span><strong>Above 10–25%</strong><p>Look at the flagged plants and watch for changes.</p></div>
          <div className="threshold high"><span>High risk</span><strong>Above 25%</strong><p>Check the field soon and ask a crop specialist.</p></div>
        </div>
        <p className="methodology-note"><ShieldCheck size={16}/><span>These levels are a simple rule for this study, not official farming thresholds. Unknown results are not counted.</span></p>
      </section>
      <section className="panel">
        <div className="panel-heading"><div className="heading-with-icon"><ScanLine size={20}/><h2>AI disease detection</h2></div><span className="badge badge-neutral">Last 7 days</span></div>
        <Findings items={findings} demo={data.user.isDemo}/>
      </section>
    </>
  );
}
