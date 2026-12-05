"use client";

import { useMemo } from "react";
import { Printer } from "lucide-react";
import { ADVICE, DAY, dateKey, predictionSeries, summarize } from "@/lib/analytics";
import { CROPS, STATUS_LABELS, cropName, type FarmData, type Scan } from "@/lib/types";

function dateLabel(value: string | Date) {
  return new Date(value).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });
}

function actionFor(scan: Scan | undefined) {
  if (!scan) return "Continue regular checks and record new observations.";
  const known = ADVICE[scan.disease || ""];
  if (known) return known.recommendation;
  if (scan.status === "wilting") return ADVICE["Water stress"].recommendation;
  if (scan.status === "pest") return "Inspect both sides of nearby leaves and confirm the pest before using any control.";
  return "Recheck the affected plant and ask a local agricultural technician to confirm the finding before treating.";
}

export function FieldReport({ data, scans, days, startDate }: { data: FarmData; scans: Scan[]; days: number; startDate: string }) {
  const report = useMemo(() => {
    const cutoff = new Date().getTime() - days * DAY;
    const recent = scans.filter(scan => new Date(scan.capturedAt).getTime() >= cutoff);
    const stats = summarize(recent);
    const checkedDays = new Set(recent.map(scan => dateKey(scan.capturedAt))).size;
    const locations = recent.filter(scan => scan.latitude !== null && scan.longitude !== null).length;
    const cropRows = CROPS.map(crop => {
      const cropScans = recent.filter(scan => scan.crop === crop.id);
      const cropStats = summarize(cropScans);
      return { crop, scans: cropScans, stats: cropStats, risk: cropStats.total ? 100 - cropStats.health : null };
    });
    const priority = [...cropRows].filter(row => row.stats.total).sort((a, b) => (b.risk ?? 0) - (a.risk ?? 0))[0];
    const flagged = recent.filter(scan => !["healthy", "unknown"].includes(scan.status)).sort((a, b) => new Date(b.capturedAt).getTime() - new Date(a.capturedAt).getTime());
    const series = predictionSeries(recent, startDate, days);
    const observed = series.slice(0, -7);
    const forecast = series.slice(-7);
    const trends = cropRows.map(row => {
      const key = `${row.crop.id}-forecast` as const;
      const estimate = forecast.at(-1)?.[key];
      const latest = [...observed].reverse().find(point => typeof point[row.crop.id] === "number")?.[row.crop.id];
      const direction = typeof estimate !== "number" || typeof latest !== "number"
        ? "Not enough recent scan days"
        : estimate - latest > 2 ? "Increasing in the trend estimate"
          : estimate - latest < -2 ? "Decreasing in the trend estimate" : "Little change in the trend estimate";
      return { crop: row.crop, estimate, direction };
    });
    const priorityFlag = priority ? flagged.find(scan => scan.crop === priority.crop.id) : undefined;
    return { stats, checkedDays, locations, cropRows, priority, flagged, priorityFlag, trends };
  }, [scans, days, startDate]);

  const endDate = dateKey(new Date());
  const startLabel = dateLabel(new Date(new Date().getTime() - (days - 1) * DAY));
  const endLabel = dateLabel(endDate);
  const latestFlag = report.priorityFlag || report.flagged[0];
  const affectedShare = report.stats.total ? Math.round(report.stats.affected / report.stats.total * 100) : 0;
  const forecastEnd = dateLabel(new Date(new Date(startDate + "T12:00:00").getTime() + 6 * DAY));

  return (
    <section className="panel field-report">
      <div className="panel-heading field-report-heading">
        <div><h2>Farm monitoring report</h2><p>Field observations for {startLabel} to {endLabel}</p></div>
        <button className="button button-compact print-report-action" onClick={() => window.print()}><Printer size={16}/>Print / save PDF</button>
      </div>
      <div className="field-report-print">
        <div className="field-report-title">
          <div><p className="field-report-kicker">CROP MONITORING SUMMARY</p><h2>{data.user.farmName}</h2></div>
          <p>Prepared {dateLabel(new Date())}<br/>Period: {startLabel} – {endLabel}</p>
        </div>
        {data.user.isDemo && <p className="field-report-demo">Sample data only — do not use this report to make farm treatment decisions.</p>}
        <div className="field-report-metrics">
          <div><span>Observations assessed</span><strong>{report.stats.total}</strong></div>
          <div><span>Days with scans</span><strong>{report.checkedDays} / {days}</strong></div>
          <div><span>Observations to check</span><strong>{report.stats.affected}{report.stats.total ? ` (${affectedShare}%)` : ""}</strong></div>
          <div><span>Scan records with GPS</span><strong>{report.locations}</strong></div>
          <div><span>Unclear results</span><strong>{report.stats.counts.unknown}</strong></div>
        </div>
        <h3>Crop condition and 7-day trend estimate</h3>
        <div className="field-report-crops">
          {report.cropRows.map(row => {
            const trend = report.trends.find(item => item.crop.id === row.crop.id);
            return <div className="field-report-crop" key={row.crop.id}>
              <strong>{row.crop.name} <small>({row.crop.local})</small></strong>
              {row.stats.total
                ? <span>{row.stats.total} observations · {row.stats.health}% healthy · {row.risk}% to check</span>
                : <span>{row.scans.length ? `${row.scans.length} unclear scan records · no classifiable observations` : "No scans in this period"}</span>}
              <span>{typeof trend?.estimate === "number" ? `Trend estimate: ${Math.round(trend.estimate)}% to check by ${forecastEnd} · ${trend.direction}` : trend?.direction}</span>
            </div>;
          })}
        </div>
        <div className="field-report-action">
          <h3>What to check next</h3>
          {report.priority && (report.priority.risk ?? 0) > 0
            ? <p>Review <strong>{report.priority.crop.name}</strong> first: it has the most observations needing a check ({Math.round(report.priority.risk ?? 0)}% across {report.priority.stats.total} observations). {report.priority.stats.total < 5 ? "This is a small sample; check more plants before comparing crops. " : ""}{actionFor(latestFlag)}</p>
            : <p>{report.stats.total ? "No unhealthy observations were recorded in this period. Continue regular field checks." : report.checkedDays ? "Scans were recorded, but none were classifiable. Review unclear results and recapture clear leaves before drawing conclusions." : "There are no scan observations in this period. Scan each crop area before drawing conclusions."}</p>}
          {latestFlag && <p className="field-report-latest">Latest flagged scan: {cropName(latestFlag.crop)} · {latestFlag.disease || STATUS_LABELS[latestFlag.status]} · {dateLabel(latestFlag.capturedAt)}{latestFlag.latitude !== null && latestFlag.longitude !== null ? ` · GPS ${latestFlag.latitude.toFixed(5)}, ${latestFlag.longitude.toFixed(5)}` : " · no GPS point"}</p>}
        </div>
        <p className="field-report-limit">Trend estimates extend recent scan patterns; they do not use local weather and are not validated disease forecasts. Missing scan days are not counted as healthy. Confirm symptoms with a local agricultural technician before treatment.</p>
      </div>
    </section>
  );
}
