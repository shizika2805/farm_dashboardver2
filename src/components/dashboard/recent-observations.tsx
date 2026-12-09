"use client";
import { ArrowRight, ChevronRight, ClipboardList } from "lucide-react";
import { STATUS_COLORS, type Scan } from "@/lib/types";
import { cropNames, dashboardCopy, statusNames, type DashboardLanguage } from "./dashboard-copy";

export function RecentObservations({ scans, language, onSelect, onHistory }: { scans: Scan[]; language: DashboardLanguage; onSelect: (scan: Scan) => void; onHistory: () => void }) {
  const t = dashboardCopy[language];
  return <section className="dash-panel dash-recent" aria-labelledby="recent-observations-title">
    <div className="dash-section-heading"><div><h2 id="recent-observations-title">{t.recent}</h2><p>{t.recentText}</p></div><button type="button" className="dash-text-link" onClick={onHistory}>{t.viewHistory}<ArrowRight size={16}/></button></div>
    {scans.length ? <div className="dash-observation-list">
      <div className="dash-observation-head" aria-hidden="true"><span>{t.crop}</span><span>{t.condition}</span><span>{t.date}</span><span>{language === "fil" ? "Klasipikasyon" : "Classification"}</span><span>{t.status}</span><span/></div>
      {scans.map(scan => <button type="button" className="dash-observation" key={scan.id} onClick={() => onSelect(scan)} aria-label={`${t.selectObservation}: ${cropNames[language][scan.crop] || scan.crop}, ${statusNames[language][scan.status] || scan.status}`}>
        <span className="dash-observation-crop"><span className="dash-crop-dot" style={{ background: STATUS_COLORS[scan.status] }}/><strong>{cropNames[language][scan.crop] || scan.crop}</strong></span>
        <span className="dash-observation-condition">{scan.disease || (scan.status === "healthy" ? t.noDiagnosis : scan.status === "unknown" ? t.unknown : t.checkPlant)}</span>
        <span className="dash-observation-date">{new Date(scan.capturedAt).toLocaleString(language === "fil" ? "fil-PH" : "en-PH", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</span>
        <span className={`dash-status dash-status-${scan.status}`}><i style={{ background: STATUS_COLORS[scan.status] }}/>{statusNames[language][scan.status] || scan.status}</span><span className="dash-review-status">{t.statusUnavailable}</span><ChevronRight className="dash-observation-arrow" size={17}/>
      </button>)}
    </div> : <div className="dash-empty"><span><ClipboardList size={22}/></span><strong>{t.noRecent}</strong><p>{t.firstCheck}</p></div>}
  </section>;
}
