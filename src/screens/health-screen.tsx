"use client";

import { useMemo, useState } from "react";
import { summarize, filteredScans, DAY } from "@/lib/analytics";
import { CROPS, STATUS_COLORS, type FarmData, type HealthStatus, type Scan } from "@/lib/types";
import { statusNames, cropNames, type DashboardLanguage } from "@/components/dashboard/dashboard-copy";

const HEALTH_STATUSES: HealthStatus[] = ["healthy", "wilting", "disease", "pest"];

interface StatusWords {
  label: string;
  meaning: string;
  action: string;
}

const STATUS_WORDS: Record<DashboardLanguage, Record<HealthStatus, StatusWords>> = {
  en: {
    healthy: { label: "Healthy", meaning: "No visible signs of stress.", action: "Keep regular field checks." },
    wilting: { label: "Wilting", meaning: "Possible lack of water or plant stress.", action: "Check water and drainage." },
    disease: { label: "Disease", meaning: "Possible plant disease.", action: "Isolate affected plants; ask an expert." },
    pest: { label: "Pest", meaning: "Possible insect or parasite.", action: "Check leaves and roots for damage." },
    unknown: { label: "Unclear", meaning: "Condition not recognized.", action: "Review manually in the field." },
  },
  fil: {
    healthy: { label: "Malusog", meaning: "Walang nakikitang sintomas.", action: "Pagmasdan lamang nang regular." },
    wilting: { label: "Nalalanta", meaning: "Posibleng lack of water o stress sa halaman.", action: "Suriin ang tubig at drainage." },
    disease: { label: "Sakit", meaning: "Posibleng plant disease.", action: "I-isolate ang apektadong halaman; magtanong sa expert." },
    pest: { label: "Peste", meaning: "Posibleng insekto o parasite.", action: "Suriin ang dahon at ugat para sa kagat-kagat." },
    unknown: { label: "Hindi tiyak", meaning: "Walang nakilalang kondisyon.", action: "I-review nang manual sa field." },
  },
};

interface Props {
  data: FarmData;
  onLocateScan?: (scan: Scan) => void;
}

const DATE_RANGES: { id: number | "all"; label: string }[] = [
  { id: 7, label: "Last 7 days" },
  { id: 30, label: "Last 30 days" },
  { id: 90, label: "Last 90 days" },
  { id: "all", label: "All time" },
];

export function HealthScreen({ data, onLocateScan }: Props) {
  const [language, setLanguage] = useState<DashboardLanguage>("en");
  const [days, setDays] = useState<number | "all">(7);
  const t = STATUS_WORDS[language];

  const currentScans = useMemo(() => {
    if (days === "all") return data.scans;
    return filteredScans(data.scans, "all", days);
  }, [data.scans, days]);

  const previousScans = useMemo(() => {
    if (days === "all") return [];
    const cutoff = Date.now() - days * DAY;
    const prevCutoff = Date.now() - (days * 2) * DAY;
    return data.scans.filter(s => new Date(s.capturedAt).getTime() >= prevCutoff && new Date(s.capturedAt).getTime() < cutoff);
  }, [data.scans, days]);

  return (
    <div className="crop-health-only">
      <div className="panel" style={{ padding: 20, marginBottom: 10, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 200 }}>
          <p style={{ margin: 0, fontSize: 14, color: "var(--muted)", flex: 1 }}>
            {language === "en"
              ? "How each crop is doing, based on recorded scans for the selected period. Colors are the same across the whole system."
              : "Kung ano ang kondisyon ng bawat halaman, batay sa mga naitalang scans para sa napiling panahon. Pare-pareho ang kulay sa buong sistemang ito."}
          </p>
          <div role="group" aria-label={language === "en" ? "Crop health language" : "Wika ng kalusugan ng pananim"}>
            <button type="button" aria-pressed={language === "en"} onClick={() => setLanguage("en")} style={{ padding: "4px 10px", fontSize: 13, border: "1px solid var(--line)", borderRadius: 6, background: language === "en" ? "var(--surface)" : "transparent", cursor: "pointer" }}>EN</button>
            <span style={{ fontSize: 12, color: "var(--muted)" }}> / </span>
            <button type="button" aria-pressed={language === "fil"} onClick={() => setLanguage("fil")} style={{ padding: "4px 10px", fontSize: 13, border: "1px solid var(--line)", borderRadius: 6, background: language === "fil" ? "var(--surface)" : "transparent", cursor: "pointer" }}>FIL</button>
          </div>
        </div>

        <div style={{ display: "flex", gap: 6, minWidth: 150 }}>
          {DATE_RANGES.map(range => (
            <button
              key={range.id}
              type="button"
              onClick={() => setDays(range.id)}
              style={{
                padding: "4px 10px",
                fontSize: 12,
                border: `1px solid ${days === range.id ? "var(--green)" : "var(--line)"}`,
                borderRadius: 6,
                background: days === range.id ? "var(--soft)" : "transparent",
                cursor: "pointer",
                color: days === range.id ? "var(--green)" : "inherit",
              }}
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {CROPS.map(crop => {
          const cropScans = currentScans.filter(scan => scan.crop === crop.id);
          const prevCropScans = previousScans.filter(scan => scan.crop === crop.id);
          const { counts, total, health, affected } = summarize(cropScans);
          const prevSummary = summarize(prevCropScans);

          const breakdown = HEALTH_STATUSES.map(status => ({
            status,
            label: statusNames[language][status],
            pct: total ? Math.round((counts[status] / total) * 100) : 0,
            color: STATUS_COLORS[status],
          }));

          const topStatus = breakdown.filter(b => b.pct > 0).sort((a, b) => b.pct - a.pct)[0];
          const topWord = topStatus ? t[topStatus.status] : null;
          const cropLabel = cropNames[language][crop.id] || crop.local;

          const hasAttention = affected > 0;
          const trend = prevSummary.total > 0 ? affected - prevSummary.affected : 0;
          const trendLabel = trend > 0 ? (language === "en" ? "Worsening" : "Lumalabis") : trend < 0 ? (language === "en" ? "Improving" : "Lumababang") : (language === "en" ? "Same" : "Pareho");

          const affectedScanWithGPS = cropScans.find(
            s => (s.status === "wilting" || s.status === "disease" || s.status === "pest") && s.latitude !== null && s.longitude !== null
          );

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
              aria-label={`${cropLabel} crop health`}
              style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 22, padding: "20px 24px", borderLeft: hasAttention ? `4px solid ${STATUS_COLORS.disease}` : "transparent" }}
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
                aria-label={`${cropLabel}: ${breakdown.map(b => `${b.label} ${b.pct}%`).join(", ")}`}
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
                  <strong style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.2 }}>{cropLabel}</strong>
                  {topWord && (
                    <small style={{ fontSize: 11, color: topWord.label === "Healthy" || topWord.label === "Malusog" ? STATUS_COLORS.healthy : STATUS_COLORS.disease, marginTop: 4, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                      {topWord.label}
                    </small>
                  )}
                </div>
              </div>

              <div style={{ flex: 1, minWidth: 220, display: "flex", flexDirection: "column", gap: 8 }}>
                {hasAttention && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", background: "var(--danger-soft)", borderRadius: 6, fontSize: 12, color: STATUS_COLORS.disease, fontWeight: 600 }}>
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: STATUS_COLORS.disease, display: "inline-block" }} />
                    {language === "en" ? "Needs attention" : "Kailangang suriin"}
                  </div>
                )}

                {breakdown.map(b => {
                  const word = t[b.status];
                  return (
                    <div key={b.status} className="legend-row" style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14 }}>
                      <span className="legend-dot" style={{ background: b.color, width: 10, height: 10, borderRadius: 3, flexShrink: 0 }} />
                      <span style={{ flex: 1 }}>{b.label}</span>
                      <strong>{b.pct}<small style={{ fontSize: 12, color: "var(--muted)", marginLeft: 2 }}>%</small></strong>
                    </div>
                  );
                })}

                {topWord && (
                  <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: "var(--soft)", fontSize: 13, color: "var(--text)" }}>
                    <strong style={{ textTransform: "uppercase", fontSize: 11, letterSpacing: "0.5px", display: "block", marginBottom: 4, color: topWord.label === "Healthy" || topWord.label === "Malusog" ? STATUS_COLORS.healthy : STATUS_COLORS.disease }}>
                      {language === "en" ? "Crop status" : "Katayuan ng pananim"}
                    </strong>
                    {topWord.meaning}<br />
                    <strong>{language === "en" ? "Do this:" : "Gawin:"} </strong>{topWord.action}
                  </div>
                )}

                {prevSummary.total > 0 && (
                  <div style={{ marginTop: 8, fontSize: 12, color: "var(--muted)", display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 10, color: trend > 0 ? STATUS_COLORS.disease : trend < 0 ? STATUS_COLORS.healthy : "var(--muted)" }}>
                      {trend > 0 ? "↑" : trend < 0 ? "↓" : "→"}
                    </span>
                    {language === "en" ? `vs previous period: ${trendLabel}` : `laban sa nakaraang panahon: ${trendLabel}`}
                  </div>
                )}

                <div style={{ marginTop: 8, fontSize: 12, color: "var(--muted)" }}>
                  {total} {total === 1 ? (language === "en" ? "scan" : "suri") : (language === "en" ? "scans" : "scans")} {language === "en" ? "recorded" : "naitala"}
                </div>

                {affectedScanWithGPS && onLocateScan && (
                  <button
                    type="button"
                    onClick={() => onLocateScan(affectedScanWithGPS)}
                    style={{
                      marginTop: 10,
                      padding: "8px 14px",
                      fontSize: 13,
                      border: `1px solid ${STATUS_COLORS.disease}`,
                      borderRadius: 6,
                      background: "transparent",
                      color: STATUS_COLORS.disease,
                      cursor: "pointer",
                      fontWeight: 600,
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <span style={{ width: 12, height: 12, borderRadius: "50%", background: STATUS_COLORS.disease, display: "inline-block" }} />
                    {language === "en" ? "View on Field Tracker" : "Tingnan sa Field Tracker"}
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
