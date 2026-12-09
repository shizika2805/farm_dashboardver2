import type { HealthStatus } from "@/lib/types";
export type DashboardLanguage = "en" | "fil";

export const dashboardCopy = {
  en: {
    dashboard: "Dashboard", overview: "Your farm overview", selectedFarm: "SELECTED FARM", singleFarm: "One farm is currently available",
    morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening", hero: "A closer look at your farm", heroText: "See your recent crop checks and decide what to check next.",
    start: "Start monitoring", track: "Track field", actionNote: "Start monitoring opens the setup. Track field opens the map.",
    period: "Monitoring period", days7: "Last 7 days", days30: "Last 30 days", days90: "Last 90 days", summary: "Monitoring summary", summaryText: "Based on recorded crop classifications",
    sessions: "Monitoring sessions", observations: "Crop observations", attention: "Need attention", followups: "Follow-ups due", notAvailable: "Not available", notTracked: "Not tracked yet", recorded: "Recorded classifications", toInspect: "Wilting, pest or disease", followupNote: "Follow-ups are not tracked yet",
    needsTitle: "What needs a closer look?", needsText: "recorded classifications may need a field check.", noNeeds: "No affected classifications recorded in this period.", noScans: "No crop observations recorded in this period.", review: "Review observations",
    health: "Crop health overview", healthText: "Recorded classifications by crop", viewHealth: "View crop health", noCrop: "No classifications in this period", classifications: "classifications", dataNote: "Counts are recorded classifications, not unique plants. One plant may appear in more than one scan.",
    recent: "Recent observations", recentText: "Latest recorded crop checks", viewHistory: "View history", crop: "Crop", condition: "Detected condition", date: "Date & time", status: "Review status", statusUnavailable: "Not tracked", noRecent: "No observations for this period.", firstCheck: "Start monitoring to record your first crop check.", selectObservation: "View observation details",
    noDiagnosis: "No diagnosis recorded", checkPlant: "No diagnosis recorded", unknown: "Unclear", open: "View", loading: "Loading monitoring data…", error: "Could not load monitoring data. Check your connection and try again.", retry: "Try again", stale: "Showing the last available results; they may be out of date.",
    system: "System status", checking: "Checking", unavailable: "Unavailable", connected: "Connected", notConfigured: "Not configured", configured: "Configured", database: "Database", model: "Detection model", camera: "Camera", drone: "Drone", noData: "No data", staleStatus: "Out of date", healthNote: "Check important findings in the field before taking action.", dashboardOnly: "Dashboard language", dashboardScope: "Dashboard only", noFarm: "No farm name",
  },
  fil: {
    dashboard: "Dashboard", overview: "Buod ng iyong sakahan", selectedFarm: "NAPILING SAKAHAN", singleFarm: "Isang sakahan pa lamang ang magagamit",
    morning: "Magandang umaga", afternoon: "Magandang hapon", evening: "Magandang gabi", hero: "Mas malinaw na tanaw sa iyong sakahan", heroText: "Tingnan ang mga huling pagsusuri at piliin ang susunod na susuriin.",
    start: "Simulan ang pagsusuri", track: "Tingnan ang bukid", actionNote: "Bubuksan ang setup o mapa ng bukid.",
    period: "Panahon ng pagsusuri", days7: "Huling 7 araw", days30: "Huling 30 araw", days90: "Huling 90 araw", summary: "Buod ng pagsusuri", summaryText: "Batay sa mga naitalang resulta",
    sessions: "Mga sesyon ng pagsusuri", observations: "Mga naitalang resulta", attention: "Dapat suriin", followups: "Mga nakatakdang follow-up", notAvailable: "Hindi pa available", notTracked: "Hindi pa naitatala", recorded: "Mga naitalang klasipikasyon", toInspect: "Pagkalanta, peste o sakit", followupNote: "Hindi pa naitatala ang follow-up",
    needsTitle: "Ano ang dapat tingnang muli?", needsText: "resulta ang maaaring kailangang suriin sa bukid.", noNeeds: "Walang naitalang apektadong resulta sa panahong ito.", noScans: "Wala pang naitalang pagsusuri sa panahong ito.", review: "Tingnan ang mga resulta",
    health: "Kalusugan ng pananim", healthText: "Mga naitalang resulta bawat pananim", viewHealth: "Tingnan ang kalusugan", noCrop: "Walang resulta sa panahong ito", classifications: "resulta", dataNote: "Bilang ito ng mga naitalang resulta, hindi ng magkakaibang halaman. Maaaring masuri nang higit sa isang beses ang isang halaman.",
    recent: "Mga huling resulta", recentText: "Pinakahuling pagsusuri ng pananim", viewHistory: "Tingnan ang kasaysayan", crop: "Pananim", condition: "Nakikitang kondisyon", date: "Petsa at oras", status: "Katayuan ng pagrepaso", statusUnavailable: "Hindi pa naitatala", noRecent: "Walang resulta sa panahong ito.", firstCheck: "Simulan ang pagsusuri upang maitala ang unang resulta.", selectObservation: "Tingnan ang detalye ng resulta",
    noDiagnosis: "Walang naitalang diagnosis", checkPlant: "Walang naitalang diagnosis", unknown: "Hindi tiyak", open: "Tingnan", loading: "Kinukuha ang mga resulta…", error: "Hindi makuha ang mga resulta. Suriin ang koneksyon at subukan muli.", retry: "Subukan muli", stale: "Ipinapakita ang huling nakuhang resulta; maaaring luma na ito.",
    system: "Katayuan ng sistema", checking: "Sinusuri", unavailable: "Hindi available", connected: "Nakakonekta", notConfigured: "Hindi naka-set up", configured: "Naka-set up", database: "Database", model: "Modelo", camera: "Kamera", drone: "Drone", noData: "Walang datos", staleStatus: "Hindi na bago", healthNote: "Suriin ang halaman sa bukid bago gumawa ng aksyon.", dashboardOnly: "Wika ng dashboard", dashboardScope: "Dashboard lamang", noFarm: "Walang pangalan ng sakahan",
  },
} as const;

export const statusNames: Record<DashboardLanguage, Record<HealthStatus, string>> = {
  en: { healthy: "Healthy", wilting: "Wilting", pest: "Pest", disease: "Disease", unknown: "Unknown" },
  fil: { healthy: "Malusog", wilting: "Nalalanta", pest: "Peste", disease: "Sakit", unknown: "Hindi tiyak" },
};
export const cropNames: Record<DashboardLanguage, Record<string, string>> = {
  en: { tomato: "Tomato", chili: "Chili", "bitter-gourd": "Bitter gourd", unknown: "Unknown" },
  fil: { tomato: "Kamatis", chili: "Sili", "bitter-gourd": "Ampalaya", unknown: "Hindi tiyak" },
};
