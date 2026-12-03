"use client";

import { ArrowRight, Sparkles } from "lucide-react";
import { forecastSummary, riskLevel } from "@/lib/analytics";
import { shortDate } from "@/lib/short-date";

export function PredictionAlert({ forecast, startDate, endDate, isDemo, onView }: { forecast: ReturnType<typeof forecastSummary> | null; startDate: string; endDate: Date; isDemo: boolean; onView?: () => void }) {
  return (
  <section className={`alert ${forecast && forecast.risk > 10 ? "" : "alert-calm"}`}>
    <Sparkles size={22}/>
    <div>
      <strong>{forecast ? `7-day outlook: ${riskLevel(forecast.risk)} for ${forecast.name.toLowerCase()}` : "No 7-day outlook yet"}</strong>
      <p>{forecast ? `Estimate from past checks. Check the crop yourself to confirm. · ${shortDate(startDate)} – ${shortDate(endDate)}${isDemo ? " · sample data" : ""}` : "Check this crop on 7 different days to get an outlook."}</p>
    </div>
    {onView && <button className="button button-compact" onClick={onView}>View<ArrowRight size={15}/></button>}
  </section>
  );
}
