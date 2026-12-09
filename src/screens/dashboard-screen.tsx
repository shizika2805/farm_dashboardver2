"use client";

import { useMemo, useState } from "react";
import { ArrowRight, CalendarDays, CalendarClock, ClipboardList, MapPinned, ScanLine, Sprout, TriangleAlert } from "lucide-react";
import { CropOverview } from "@/components/dashboard/crop-overview";
import { RecentObservations } from "@/components/dashboard/recent-observations";
import { dashboardCopy, type DashboardLanguage } from "@/components/dashboard/dashboard-copy";
import { useDashboardSummary } from "@/data/use-dashboard-summary";
import { dashboardTotals } from "@/lib/dashboard";
import type { FarmData, Page, Scan } from "@/lib/types";

interface Props {
  data: FarmData;
  navigate: (page: Page) => void;
  onTrackField: () => void;
  onStartMonitoring: () => void;
  onSelect: (scan: Scan) => void;
  clock: Date | null;
}

export function DashboardScreen({ data, navigate, onTrackField, onStartMonitoring, onSelect, clock }: Props) {
  const [language, setLanguage] = useState<DashboardLanguage>("en");
  const [days, setDays] = useState(7);
  const { data: summary, error, loading, retry } = useDashboardSummary(days, data.user.id, data.user.farmId, data.scans);
  const current = summary?.days === days ? summary : null;
  const totals = useMemo(() => dashboardTotals(current?.groups || []), [current]);
  const t = dashboardCopy[language];
  const hour = clock?.getHours() ?? 9;
  const greeting = hour < 12 ? t.morning : hour < 18 ? t.afternoon : t.evening;
  const farmer = data.user.fullName.split(" ")[0];

  function switchLanguage(value: DashboardLanguage) { setLanguage(value); }

  const cards = [
    { icon: ClipboardList, title: t.observations, value: totals.observations.toLocaleString(), detail: t.recorded, muted: false },
    { icon: TriangleAlert, title: t.attention, value: totals.attention.toLocaleString(), detail: t.toInspect, muted: false, attention: true },
    { icon: CalendarClock, title: t.followups, value: t.notAvailable, detail: t.followupNote, muted: true },
  ];

  return <div className="dash-page">
    <header className="dash-topbar"><div className="dash-topbar-title"><span>{t.dashboard}</span><h1>{t.overview}</h1></div><div className="clock dash-clock" aria-label={language === "fil" ? "Kasalukuyang petsa at oras" : "Current date and time"}><CalendarDays size={20}/><div><strong>{clock ? clock.toLocaleDateString(language === "fil" ? "fil-PH" : "en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : "—"}</strong><span>{clock ? clock.toLocaleTimeString(language === "fil" ? "fil-PH" : "en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—"}</span></div></div><div className="dash-language" role="group" aria-label={t.dashboardOnly}><button type="button" aria-pressed={language === "en"} onClick={() => switchLanguage("en")}>EN</button><span>/</span><button type="button" aria-pressed={language === "fil"} onClick={() => switchLanguage("fil")}>FIL</button></div></header>

    <section className="dash-welcome" aria-labelledby="dashboard-greeting">
      <div className="dash-welcome-content">
        <h2 id="dashboard-greeting">{greeting}{farmer ? `, ${farmer}` : ""}!</h2><p className="dash-welcome-title">{t.hero}</p><p className="dash-welcome-copy">{t.heroText}</p>
        <div className="dash-actions"><button type="button" className="dash-primary" onClick={onStartMonitoring}><ScanLine size={19}/>{t.start}<ArrowRight size={17}/></button><button type="button" className="dash-secondary" onClick={onTrackField}><MapPinned size={19}/>{t.track}</button></div>
        <p className="dash-action-note">{t.actionNote}</p>
      </div><div className="dash-welcome-graphic" aria-hidden="true"><span className="dash-graphic-ring"><Sprout size={57}/></span><span className="dash-graphic-dot dash-graphic-dot-one"/><span className="dash-graphic-dot dash-graphic-dot-two"/></div>
    </section>

    <section aria-labelledby="monitoring-summary-title" className="dash-summary-section">
      <div className="dash-summary-heading"><div><h2 id="monitoring-summary-title">{t.summary}</h2><p>{t.summaryText}</p></div><label className="dash-period"><span>{t.period}</span><select aria-label={t.period} value={days} onChange={event => setDays(Number(event.target.value))}><option value={7}>{t.days7}</option><option value={30}>{t.days30}</option><option value={90}>{t.days90}</option></select></label></div>
      {error && <div className="dash-error" role="alert"><TriangleAlert size={18}/><span>{current ? t.stale : t.error}</span><button type="button" onClick={retry}>{t.retry}</button></div>}
      <div className="dash-stats">{cards.map(({ icon: Icon, title, value, detail, muted, attention }) => <article className={`dash-stat${attention ? " dash-stat-attention" : ""}${attention && current && totals.attention > 0 ? " has-attention" : ""}`} key={title}><div className="dash-stat-heading"><span>{title}</span><span className="dash-stat-icon"><Icon size={18}/></span></div><strong className={muted ? "dash-stat-unavailable" : ""}>{!muted && !current ? "—" : value}</strong><p>{detail}</p></article>)}</div>
      {loading && !current && <p className="dash-loading" role="status">{t.loading}</p>}
    </section>

    {current && <>
      <section className="dash-attention"><span className="dash-attention-icon"><TriangleAlert size={19}/></span><div><strong>{t.needsTitle}</strong><p>{totals.observations === 0 ? t.noScans : totals.attention ? `${totals.attention.toLocaleString()} ${t.needsText}` : t.noNeeds}</p></div>{totals.attention > 0 && <button type="button" onClick={() => navigate("history")}>{t.review}<ArrowRight size={16}/></button>}</section>
      <CropOverview counts={totals.crops} otherCrops={totals.otherCrops} language={language} onOpen={() => navigate("health")}/>
      <RecentObservations scans={current.recent} language={language} onSelect={onSelect} onHistory={() => navigate("history")}/>
      <p className="dash-safety"><Sprout size={16}/>{t.healthNote}</p>
    </>}
  </div>;
}
