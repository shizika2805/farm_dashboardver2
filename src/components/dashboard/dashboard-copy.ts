import type { HealthStatus } from "@/lib/types";
export type DashboardLanguage = "en" | "fil";

export const dashboardCopy = {
  en: {
    dashboard: "Dashboard", overview: "Your Farm Overview", selectedFarm: "SELECTED FARM", singleFarm: "One farm is currently available",
    morning: "Good Morning", afternoon: "Good Afternoon", evening: "Good Evening", hero: "A Closer Look At Your Farm", heroText: "See your recent crop checks and decide what to check next.",
    start: "Start Monitoring", track: "Track Field", actionNote: "Start monitoring opens the setup. Track field opens the map.",
    period: "Monitoring Period", days7: "Last 7 Days", days30: "Last 30 Days", days90: "Last 90 Days", summary: "Monitoring Summary", summaryText: "Based on recorded crop classifications",
    sessions: "Monitoring Sessions", observations: "Crop Observations", attention: "Need Attention", followups: "Follow-Ups Due", notAvailable: "Not Available", notTracked: "Not Tracked Yet", recorded: "Recorded Classifications", toInspect: "Wilting, Pest Or Disease", followupNote: "Follow-ups are not tracked yet",
    needsTitle: "What Needs A Closer Look?", needsText: "recorded classifications may need a field check.", noNeeds: "No affected classifications recorded in this period.", noScans: "No crop observations recorded in this period.", review: "Review Observations",
    health: "Crop Health Overview", healthText: "Recorded classifications by crop", viewHealth: "View Crop Health", noCrop: "No classifications in this period", classifications: "classifications", dataNote: "Counts are recorded classifications, not unique plants. One plant may appear in more than one scan.",
    recent: "Recent Observations", recentText: "Latest recorded crop checks", viewHistory: "View History", crop: "Crop", condition: "Detected Condition", date: "Date & Time", status: "Review Status", statusUnavailable: "Not Tracked", noRecent: "No observations for this period.", firstCheck: "Start monitoring to record your first crop check.", selectObservation: "View observation details",
    noDiagnosis: "No Diagnosis Recorded", checkPlant: "No Diagnosis Recorded", unknown: "Unclear", open: "View", loading: "Loading monitoring data…", error: "Could not load monitoring data. Check your connection and try again.", retry: "Try again", stale: "Showing cached results. They may be out of date or incomplete.",
    system: "System Status", checking: "Checking", unavailable: "Unavailable", connected: "Connected", notConfigured: "Not configured", configured: "Configured", database: "Database", model: "Detection Model", camera: "Camera", drone: "Drone", noData: "No Data", staleStatus: "Out Of Date", healthNote: "Check important findings in the field before taking action.", dashboardOnly: "Dashboard language", dashboardScope: "Dashboard only", noFarm: "No farm name",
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
    noDiagnosis: "Walang naitalang diagnosis", checkPlant: "Walang naitalang diagnosis", unknown: "Hindi tiyak", open: "Tingnan", loading: "Kinukuha ang mga resulta…", error: "Hindi makuha ang mga resulta. Suriin ang koneksyon at subukan muli.", retry: "Subukan muli", stale: "Ipinapakita ang naka-save na resulta; maaaring luma o hindi kumpleto ito.",
    system: "Katayuan ng sistema", checking: "Sinusuri", unavailable: "Hindi available", connected: "Nakakonekta", notConfigured: "Hindi naka-set up", configured: "Naka-set up", database: "Database", model: "Modelo", camera: "Kamera", drone: "Drone", noData: "Walang datos", staleStatus: "Hindi na bago", healthNote: "Suriin ang halaman sa bukid bago gumawa ng aksyon.", dashboardOnly: "Wika ng dashboard", dashboardScope: "Dashboard lamang", noFarm: "Walang pangalan ng sakahan",
  },
} as const;

export const statusNames: Record<DashboardLanguage, Record<HealthStatus, string>> = {
  en: { healthy: "Healthy", wilting: "Wilting", pest: "Pest", disease: "Disease", unknown: "Unknown" },
  fil: { healthy: "Malusog", wilting: "Nalalanta", pest: "Peste", disease: "Sakit", unknown: "Hindi tiyak" },
};
export const cropNames: Record<DashboardLanguage, Record<string, string>> = {
  en: { tomato: "Tomato", chili: "Chili", "bitter-gourd": "Bitter Gourd", unknown: "Unknown" },
  fil: { tomato: "Kamatis", chili: "Sili", "bitter-gourd": "Ampalaya", unknown: "Hindi tiyak" },
};
