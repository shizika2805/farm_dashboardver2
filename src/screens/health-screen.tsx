"use client";

import { summarize } from "@/lib/analytics";
import { CROPS, STATUS_COLORS, STATUS_LABELS, type FarmData, type HealthStatus } from "@/lib/types";

const HEALTH_STATUSES: HealthStatus[] = ["healthy", "wilting", "disease", "pest"];

interface Props {
  data: FarmData;
}

function statusWords(status: HealthStatus) {
  const words: Record<HealthStatus, { label: string; meaning: string; action: string }> = {
    healthy: { label: "Malusog", meaning: "Walang nakikitang sintomas.", action: "Pagmasdan lamang nang regular." },
    wilting: { label: "Nanlalanta", meaning: "Posibleng lack of water o stress sa halaman.", action: "Suriin ang tubig at drainage." },
    disease: { label: "May sakit", meaning: "Posibleng plant disease.", action: "I-isolate ang apektadong halaman; magtanong sa expert." },
    pest: { label: "May pest", meaning: "Posibleng insekto o parasite.", action: "Suriin ang dahon at ugat para sa kagat-kagat." },
    unknown: { label: "Hindi kilala", meaning: "Walang nakilalang kondisyon.", action: "I-review nang manual sa field." },
  };
  return words[status];
}

export function HealthScreen({ data }: Props) {
  return (
    <div className="crop-health-only">
      <div className="panel" style={{ padding: 20, marginBottom: 10 }}>
        <p style={{ margin: 0, fontSize: 14, color: "var(--muted)" }}>
          Kung ano ang kondisyon ng bawat halaman batay sa lahat ng naitalang scans. Ang kulay ay pare-pareho sa buong sistemang ito.
        </p>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {CROPS.map(crop => {
          const cropScans = data.scans.filter(scan => scan.crop === crop.id);
          const { counts, total } = summarize(cropScans);

          const breakdown = HEALTH_STATUSES.map(status => ({
            status,
            label: STATUS_LABELS[status],
            pct: total ? Math.round((counts[status] / total) * 100) : 0,
            color: STATUS_COLORS[status],
          }));

          const topStatus = breakdown
            .filter(b => b.pct > 0)
            .sort((a, b) => b.pct - a.pct)[0];
          const topWord = topStatus ? statusWords(topStatus.status) : null;

          let offset = 0;
          const segments = breakdown
            .filter(b => b.pct > 0)
            .map(b => {
              const start = offset;
              offset += (b.pct / 100) * 360;
              const end = Math.max(start, offset - 2);
              return `${b.color} ${start}deg ${end}deg, var(--surface) ${end}deg ${offset}deg`;
            });

          return (
            <section
              className="panel crop-health-card"
              key={crop.id}
              aria-label={`${crop.local} (${crop.name}) crop health`}
              style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 22, padding: "20px 24px" }}
            >
              <div
                className="donut-chart"
                style={{
                  width: 170,
                  height: 170,
                  background: total ? `conic-gradient(${segments.join(",")})` : "var(--line)",
                  borderRadius: "50%",
                  flexShrink: 0,
                }}
                role="img"
                aria-label={`${crop.local}: ${breakdown.map(b => `${b.label} ${b.pct}%`).join(", ")}`}
              >
                <div
                  className="donut-center"
                  style={{
                    inset: 26,
                    borderRadius: "50%",
                    background: "var(--surface)",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 10,
                  }}
                >
                  <strong style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.2 }}>{crop.local}</strong>
                  {topWord && (
                    <small style={{ fontSize: 11, color: topWord.label === "Malusog" ? "var(--green)" : "var(--danger)", marginTop: 4, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                      {topWord.label}
                    </small>
                  )}
                </div>
              </div>

              <div style={{ flex: 1, minWidth: 220, display: "flex", flexDirection: "column", gap: 8 }}>
                {breakdown.map(b => (
                  <div key={b.status} className="legend-row" style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14 }}>
                    <span className="legend-dot" style={{ background: b.color, width: 10, height: 10, borderRadius: 3, flexShrink: 0 }} />
                    <span style={{ flex: 1 }}>{b.label}</span>
                    <strong>{b.pct}<small style={{ fontSize: 12, color: "var(--muted)", marginLeft: 2 }}>%</small></strong>
                  </div>
                ))}
                {topWord && (
                  <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: "var(--soft)", fontSize: 13, color: "var(--text)" }}>
                    <strong style={{ textTransform: "uppercase", fontSize: 11, letterSpacing: "0.5px", display: "block", marginBottom: 4, color: topWord.label === "Malusog" ? "var(--green)" : "var(--danger)" }}>
                      {crop.local} status
                    </strong>
                    {topWord.meaning}<br />
                    <strong>Gawin: </strong>{topWord.action}
                  </div>
                )}
                <div style={{ marginTop: 8, fontSize: 12, color: "var(--muted)" }}>
                  {total} scan{total === 1 ? "" : "s"} recorded
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
