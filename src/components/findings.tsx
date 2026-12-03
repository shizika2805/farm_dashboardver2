"use client";

import { ShieldCheck } from "lucide-react";
import { CROPS, STATUS_LABELS, cropName, type Scan } from "@/lib/types";
import { adviceFor } from "@/lib/advice";
import { CropIcon, EmptyState } from "./ui";

export function Findings({ items, demo }: { items: Scan[]; demo: boolean }) {
  if (!items.length) return <EmptyState title="No saved problems to check" text="Only saved camera results appear here. Keep checking your crops; the camera may miss signs of trouble."/>;
  return (
    <div>
      {items.map(scan => {
        const advice = adviceFor(scan);
        const local = CROPS.find(c => c.id === scan.crop)?.local;
        return (
          <article className="finding" key={scan.id}>
            <CropIcon crop={scan.crop} size={34}/>
            <div>
              <h3>{cropName(scan.crop)}{local && <small>({local})</small>}<span className={`badge ${scan.status === "disease" ? "badge-red" : "badge-amber"}`}>{STATUS_LABELS[scan.status]}</span></h3>
              <p className="finding-name">{scan.disease || `${STATUS_LABELS[scan.status]} detected`} · {Math.round(scan.confidence)}% confidence</p>
              <dl>
                <div><dt>Possible cause</dt><dd>{advice.cause}</dd></div>
                <div><dt>What to do</dt><dd>{advice.recommendation}</dd></div>
              </dl>
            </div>
          </article>
        );
      })}
      <p className="methodology-note"><ShieldCheck size={16}/><span>{demo ? "These are sample findings for the demo farm. " : ""}AI results are a guide. Check the plant yourself or ask an agronomist before treating.</span></p>
    </div>
  );
}
