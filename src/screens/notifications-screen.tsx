"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Bell, CheckCircle2, Clock, MapPin } from "lucide-react";
import { STATUS_COLORS, cropName, type FarmData, type HealthStatus, type Scan } from "@/lib/types";

type FollowUpPhase = "before" | "during" | "after";

const PHASE_LABELS: Record<FollowUpPhase, string> = {
  before: "Before follow-up",
  during: "During follow-up",
  after: "After follow-up",
};

const CONDITION_LABELS: Record<HealthStatus, string> = {
  healthy: "Healthy",
  wilting: "Wilting",
  disease: "Possible Disease",
  pest: "Possible Pest",
  unknown: "Unknown",
};

function getFollowUpPhase(scan: Scan): FollowUpPhase {
  const ageHours = (Date.now() - new Date(scan.capturedAt).getTime()) / 3600000;
  if (ageHours < 24) return "before";
  if (ageHours < 72) return "during";
  return "after";
}

function getPhaseMessage(phase: FollowUpPhase, scan: Scan): string {
  const crop = cropName(scan.crop);
  const condition = CONDITION_LABELS[scan.status];
  if (phase === "before") {
    return `Upcoming follow-up needed: ${condition} detected on ${crop}. Prepare to re-check this area.`;
  }
  if (phase === "during") {
    return `Follow-up window active: Check ${crop} in this area for ${condition.toLowerCase()} progression.`;
  }
  return `Follow-up completed window: Review ${crop} (${condition.toLowerCase()}) and confirm if another check is needed.`;
}

interface Props {
  data: FarmData;
  onLocateScan: (scan: Scan) => void;
}

export function NotificationsScreen({ data, onLocateScan }: Props) {
  const [phaseFilter, setPhaseFilter] = useState<FollowUpPhase | "all">("all");

  const flaggedScans = useMemo(() => {
    return data.scans
      .filter(scan => scan.status === "wilting" || scan.status === "disease" || scan.status === "pest")
      .map(scan => ({ scan, phase: getFollowUpPhase(scan) }));
  }, [data.scans]);

  const filtered = useMemo(() => {
    if (phaseFilter === "all") return flaggedScans;
    return flaggedScans.filter(item => item.phase === phaseFilter);
  }, [flaggedScans, phaseFilter]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <section
        className="panel"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          padding: "14px 18px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Bell size={18} />
          <span style={{ fontWeight: 600 }}>
            {flaggedScans.length} area{flaggedScans.length === 1 ? "" : "s"} needing follow-up monitoring
          </span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {(["all", "before", "during", "after"] as const).map(phase => (
            <button
              key={phase}
              type="button"
              className={`button button-compact ${phaseFilter === phase ? "button-primary" : ""}`}
              onClick={() => setPhaseFilter(phase)}
            >
              {phase === "all" ? "All" : PHASE_LABELS[phase]}
            </button>
          ))}
        </div>
      </section>

      {!filtered.length ? (
        <section className="panel" style={{ padding: 28, textAlign: "center", color: "var(--muted)" }}>
          No follow-up monitoring alerts for this filter.
        </section>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {filtered.slice(0, 60).map(({ scan, phase }) => (
            <article
              key={scan.id}
              className="panel"
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 14,
                padding: "16px 20px",
                borderLeft: `4px solid ${STATUS_COLORS[scan.status]}`,
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1, minWidth: 240 }}>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
                  <strong style={{ fontSize: 16 }}>{cropName(scan.crop)}</strong>
                  <span className="classification" style={{ fontWeight: 600 }}>
                    <i style={{ background: STATUS_COLORS[scan.status] }} />
                    {CONDITION_LABELS[scan.status]}
                  </span>
                  <span
                    className="badge badge-neutral"
                    style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                  >
                    {phase === "before" ? <Clock size={12} /> : phase === "during" ? <AlertTriangle size={12} /> : <CheckCircle2 size={12} />}
                    {PHASE_LABELS[phase]}
                  </span>
                </div>

                <p style={{ fontSize: 14, margin: 0 }}>{getPhaseMessage(phase, scan)}</p>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", fontSize: 12, color: "var(--muted)" }}>
                  <span>
                    Detected: {new Date(scan.capturedAt).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span>
                    {scan.latitude !== null && scan.longitude !== null
                      ? `GPS: ${scan.latitude.toFixed(5)}, ${scan.longitude.toFixed(5)}`
                      : "No GPS coordinates recorded"}
                  </span>
                </div>
              </div>

              {scan.latitude !== null && scan.longitude !== null && (
                <button
                  type="button"
                  className="button button-compact button-primary"
                  onClick={() => onLocateScan(scan)}
                >
                  <MapPin size={14} />
                  View on Field Tracker
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
