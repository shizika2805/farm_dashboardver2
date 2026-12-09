"use client";
import { ArrowRight } from "lucide-react";
import { CropIcon } from "@/components/ui";
import { CROPS, STATUS_COLORS, type Crop, type HealthStatus } from "@/lib/types";
import { DASHBOARD_STATUSES, type DashboardCounts } from "@/lib/dashboard";
import { cropNames, dashboardCopy, statusNames, type DashboardLanguage } from "./dashboard-copy";

export function CropOverview({ counts, otherCrops, language, onOpen }: { counts: Record<Crop, DashboardCounts>; otherCrops: number; language: DashboardLanguage; onOpen: () => void }) {
  const t = dashboardCopy[language];
  const labels = statusNames[language];
  const ordered = ["tomato", "chili", "bitter-gourd"] as const;
  return <section className="dash-panel dash-crops" aria-labelledby="crop-overview-title">
    <div className="dash-section-heading"><div><p className="dash-section-kicker">{language === "fil" ? "MGA PANANIM" : "YOUR CROPS"}</p><h2 id="crop-overview-title">{t.health}</h2><p>{t.healthText}</p></div><button type="button" className="dash-text-link" onClick={onOpen}>{t.viewHealth}<ArrowRight size={16}/></button></div>
    <div className="dash-crop-list">{ordered.map(id => {
      const crop = CROPS.find(item => item.id === id)!;
      const values = counts[id];
      const total = DASHBOARD_STATUSES.reduce((sum, status) => sum + values[status], 0);
      const shown: HealthStatus[] = values.unknown ? DASHBOARD_STATUSES : DASHBOARD_STATUSES.filter(status => status !== "unknown");
      return <article className="dash-crop-row" key={id}>
        <div className="dash-crop-top"><div className="dash-crop-identity"><CropIcon crop={id} size={23}/><div><strong>{cropNames[language][id]}</strong><small>{language === "en" ? crop.local : crop.name}</small></div></div><span>{total ? `${total.toLocaleString()} ${t.classifications}` : t.noCrop}</span></div>
        <div className="dash-stacked-bar" role="img" aria-label={`${cropNames[language][id]}: ${shown.map(status => `${labels[status]} ${values[status]}`).join(", ")}`}>
          {total > 0 && shown.map(status => values[status] > 0 && <span key={status} style={{ width: `${values[status] / total * 100}%`, background: STATUS_COLORS[status] }}/>) }
        </div>
        <div className="dash-crop-counts">{shown.map(status => <span key={status}><i style={{ background: STATUS_COLORS[status] }}/>{labels[status]} <strong>{values[status].toLocaleString()}</strong></span>)}</div>
      </article>;
    })}</div>
    {otherCrops > 0 && <p className="dash-fine-print">{language === "fil" ? `${otherCrops.toLocaleString()} resulta ng hindi natukoy na pananim ay kasama sa kabuuan, ngunit hindi sa mga bar.` : `${otherCrops.toLocaleString()} classifications of other or unknown crops are included in the total, but not these bars.`}</p>}
  </section>;
}
