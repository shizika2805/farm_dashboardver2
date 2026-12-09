"use client";

import { summarize } from "@/lib/analytics";
import { CROPS, STATUS_COLORS, STATUS_LABELS, type FarmData, type HealthStatus } from "@/lib/types";

const HEALTH_STATUSES: HealthStatus[] = ["healthy", "wilting", "pest", "disease"];

interface Props {
  data: FarmData;
}

export function HealthScreen({ data }: Props) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div
        className="crop-health-donuts"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: 18,
        }}
      >
        {CROPS.map(crop => {
          const cropScans = data.scans.filter(scan => scan.crop === crop.id);
          const { counts, total } = summarize(cropScans);

          let offset = 0;
          const segments = HEALTH_STATUSES.filter(status => counts[status] > 0).map(status => {
            const start = offset;
            offset += (counts[status] / (total || 1)) * 360;
            const end = Math.max(start, offset - 2);
            return `${STATUS_COLORS[status]} ${start}deg ${end}deg, var(--surface) ${end}deg ${offset}deg`;
          });

          const ariaBreakdown = HEALTH_STATUSES.map(
            status => `${STATUS_LABELS[status]} ${total ? Math.round((counts[status] / total) * 100) : 0}%`
          ).join(", ");

          return (
            <section
              className="panel"
              key={crop.id}
              aria-label={`${crop.local} (${crop.name}) crop health`}
              style={{
                display: "flex",
                flexDirection: "row",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "flex-start",
                gap: "20px 36px",
                padding: "24px 28px",
              }}
            >
              <div
                className="donut-chart"
                style={{
                  width: 190,
                  height: 190,
                  background: total ? `conic-gradient(${segments.join(",")})` : "var(--line)",
                }}
                role="img"
                aria-label={`${crop.local} (${crop.name}): ${ariaBreakdown}`}
              >
                <div
                  className="donut-center"
                  style={{ inset: 24, padding: 12, textAlign: "center" }}
                >
                  <strong style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.2 }}>
                    {crop.local}
                  </strong>
                  <small style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>
                    {crop.name}
                  </small>
                </div>
              </div>

              <div className="donut-legend" style={{ flex: 1, minWidth: 200, maxWidth: 320 }}>
                {HEALTH_STATUSES.map(status => {
                  const pct = total ? Math.round((counts[status] / total) * 100) : 0;
                  return (
                    <div className="legend-row" key={status}>
                      <span className="legend-dot" style={{ background: STATUS_COLORS[status] }} />
                      <span>{STATUS_LABELS[status]}</span>
                      <strong>
                        {pct}
                        <small>%</small>
                      </strong>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
