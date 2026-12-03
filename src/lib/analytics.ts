import { CROPS, type Crop, type CropFilter, type PredictionSnapshot, type Scan } from "./types";
export const DAY = 86400000;
export function filteredScans(scans: Scan[], crop: CropFilter = "all", days = 7) {
  const cutoff = Date.now() - days * DAY;
  return scans.filter(s => (crop === "all" || s.crop === crop) && new Date(s.capturedAt).getTime() >= cutoff);
}
export function summarize(scans: Scan[]) {
  const counts = { healthy: 0, wilting: 0, disease: 0, pest: 0, unknown: 0 };
  scans.forEach(s => { counts[s.status] += s.count; });
  const total = counts.healthy + counts.wilting + counts.disease + counts.pest;
  const health = total ? Math.round(counts.healthy / total * 100) : 0;
  return { counts, total, health, affected: total - counts.healthy, unknown: counts.unknown };
}
export function riskLevel(value: number) { return value <= 10 ? "Low risk" : value <= 25 ? "Moderate risk" : "High risk"; }
export function dateKey(date: Date | string, timeZone?: string) {
  const value = new Date(date);
  if (timeZone) {
    const parts = new Intl.DateTimeFormat("en", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(value);
    const get = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value || "00";
    return `${get("year")}-${get("month")}-${get("day")}`;
  }
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}
export type ChartPoint = { date: string; label: string; prediction?: boolean } & Partial<Record<Crop | `${Crop}-forecast`, number>>;
export function historySeries(scans: Scan[], days = 30, risk = false, timeZone?: string): ChartPoint[] {
  const grouped = new Map<string, Scan[]>();
  scans.forEach(s => { const key = dateKey(s.capturedAt, timeZone); grouped.set(key, [...(grouped.get(key) || []), s]); });
  const today = dateKey(new Date(), timeZone);
  const todayUtc = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(todayUtc - (days - 1 - i) * DAY).toISOString().slice(0, 10);
    const point: ChartPoint = { date, label: new Date(date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) };
    CROPS.forEach(crop => {
      const rows = (grouped.get(date) || []).filter(s => s.crop === crop.id);
      const stats = summarize(rows);
      if (stats.total) point[crop.id] = risk ? 100 - stats.health : stats.health;
    });
    return point;
  });
}
export function predictionSeries(scans: Scan[], startDate: string, historyDays = 30, timeZone?: string): ChartPoint[] {
  const history = historySeries(scans, historyDays, true, timeZone);
  const last = history[history.length - 1];
  const firstForecastUtc = Date.parse(`${startDate}T00:00:00Z`);
  const forecasts: ChartPoint[] = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(firstForecastUtc + i * DAY).toISOString().slice(0, 10);
    return { date, label: new Date(date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }), prediction: true };
  });
  CROPS.forEach(crop => {
    // Keep unrounded daily rates and their known-observation counts. Weighting
    // prevents a day with one classified observation from influencing the line
    // as much as a day with many observations.
    const daily = new Map<string, { known: number; healthy: number }>();
    scans.forEach(scan => {
      if (scan.crop !== crop.id || !["healthy", "wilting", "disease", "pest"].includes(scan.status) || scan.count <= 0) return;
      const key = dateKey(scan.capturedAt, timeZone);
      const totals = daily.get(key) || { known: 0, healthy: 0 };
      totals.known += scan.count;
      if (scan.status === "healthy") totals.healthy += scan.count;
      daily.set(key, totals);
    });
    const samples = history.slice(-14).map((point, i) => {
      const totals = daily.get(point.date);
      return totals && totals.known > 0
        ? { x: i, y: 100 * (totals.known - totals.healthy) / totals.known, weight: totals.known }
        : null;
    }).filter((sample): sample is { x: number; y: number; weight: number } => sample !== null);
    if (samples.length < 7) return;
    const totalWeight = samples.reduce((sum, p) => sum + p.weight, 0);
    const meanX = samples.reduce((sum, p) => sum + p.weight * p.x, 0) / totalWeight;
    const meanY = samples.reduce((sum, p) => sum + p.weight * p.y, 0) / totalWeight;
    const denominator = samples.reduce((sum, p) => sum + p.weight * (p.x - meanX) ** 2, 0);
    const slope = denominator
      ? samples.reduce((sum, p) => sum + p.weight * (p.x - meanX) * (p.y - meanY), 0) / denominator
      : 0;
    if (last[crop.id] !== undefined) last[`${crop.id}-forecast`] = last[crop.id];
    forecasts.forEach(point => {
      const offset = Math.max(1, Math.round((Date.parse(`${point.date}T00:00:00Z`) - Date.parse(`${last.date}T00:00:00Z`)) / DAY));
      point[`${crop.id}-forecast`] = Math.round(Math.max(0, Math.min(100, meanY + slope * (13 + offset - meanX))) * 10) / 10;
    });
  });
  return [...history, ...forecasts];
}
export function forecastSummary(scans: Scan[], startDate: string) {
  const points = predictionSeries(scans, startDate).filter(p => p.prediction);
  const crops = CROPS.map(c => ({ ...c, risk: points.length ? points[points.length - 1][`${c.id}-forecast`] : undefined })).filter((c): c is typeof c & { risk: number } => typeof c.risk === "number");
  return crops.sort((a, b) => b.risk - a.risk)[0] || null;
}
export function evaluateSavedForecasts(predictions: PredictionSnapshot[], scans: Scan[], timeZone?: string) {
  const outcomes = new Map<string, Scan[]>();
  for (const scan of scans) {
    const key = `${scan.crop}:${dateKey(scan.capturedAt, timeZone)}`;
    outcomes.set(key, [...(outcomes.get(key) || []), scan]);
  }
  const errors = predictions.flatMap(prediction => {
    if (prediction.targetDate >= dateKey(new Date(), timeZone)) return [];
    const observed = outcomes.get(`${prediction.crop}:${prediction.targetDate}`) || [];
    const summary = summarize(observed);
    return summary.total ? [Math.abs(prediction.risk - (100 - summary.health))] : [];
  });
  return errors.length
    ? { comparisons: errors.length, meanAbsoluteError: Math.round(errors.reduce((sum, error) => sum + error, 0) / errors.length * 10) / 10 }
    : null;
}
export const ADVICE: Record<string, { cause: string; recommendation: string }> = {
  "Early blight": { cause: "Alternaria fungi can spread in warm, humid conditions, especially on older leaves.", recommendation: "Inspect the lower leaves, remove affected foliage, improve airflow, and water at the soil level. Ask a local agronomist to confirm the diagnosis before treatment." },
  "Leaf curl": { cause: "Leaf curl may be associated with whitefly-transmitted viruses, mites, or environmental stress.", recommendation: "Check the underside of leaves for whiteflies and mites. Isolate affected plants and monitor nearby crops. Seek local confirmation before using crop protection products." },
  "Downy mildew": { cause: "Extended leaf wetness and humid weather can encourage downy mildew development.", recommendation: "Improve ventilation, avoid overhead irrigation, and inspect the underside of leaves. Remove badly affected material and consult a local agronomist." },
  "Aphid activity": { cause: "Tender growth can attract sap-feeding insects. Sticky residue and curling leaves can be early signs.", recommendation: "Inspect both sides of leaves, preserve beneficial insects, and use locally approved integrated pest management after confirming the pest." },
  "Water stress": { cause: "Wilting can result from under-watering, over-watering, root damage, or high temperatures.", recommendation: "Check soil moisture and drainage before changing irrigation. Recheck the plant in cooler conditions and inspect the roots if symptoms continue." },
};
