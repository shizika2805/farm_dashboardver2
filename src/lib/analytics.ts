import { type CropFilter, type Scan } from "./types";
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
export function dateKey(date: Date | string, timeZone?: string) {
  const value = new Date(date);
  if (timeZone) {
    const parts = new Intl.DateTimeFormat("en", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(value);
    const get = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value || "00";
    return `${get("year")}-${get("month")}-${get("day")}`;
  }
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}
export const ADVICE: Record<string, { cause: string; recommendation: string }> = {
  "Early blight": { cause: "Alternaria fungi can spread in warm, humid conditions, especially on older leaves.", recommendation: "Inspect the lower leaves, remove affected foliage, improve airflow, and water at the soil level. Ask a local agronomist to confirm the diagnosis before treatment." },
  "Leaf curl": { cause: "Leaf curl may be associated with whitefly-transmitted viruses, mites, or environmental stress.", recommendation: "Check the underside of leaves for whiteflies and mites. Isolate affected plants and monitor nearby crops. Seek local confirmation before using crop protection products." },
  "Downy mildew": { cause: "Extended leaf wetness and humid weather can encourage downy mildew development.", recommendation: "Improve ventilation, avoid overhead irrigation, and inspect the underside of leaves. Remove badly affected material and consult a local agronomist." },
  "Aphid activity": { cause: "Tender growth can attract sap-feeding insects. Sticky residue and curling leaves can be early signs.", recommendation: "Inspect both sides of leaves, preserve beneficial insects, and use locally approved integrated pest management after confirming the pest." },
  "Water stress": { cause: "Wilting can result from under-watering, over-watering, root damage, or high temperatures.", recommendation: "Check soil moisture and drainage before changing irrigation. Recheck the plant in cooler conditions and inspect the roots if symptoms continue." },
};
