"use client";
import { useDashboardHealth } from "@/data/use-dashboard-health";
import { dashboardCopy, type DashboardLanguage } from "./dashboard-copy";

export function DashboardSystemStatus({ language }: { language: DashboardLanguage }) {
  const { health, failed } = useDashboardHealth();
  const t = dashboardCopy[language];
  const values = [
    { label: t.database, state: health?.database },
    { label: t.model, state: health?.model },
    { label: language === "fil" ? "Serbisyo ng Pi camera" : "Pi camera service", state: health?.camera },
  ];
  const describe = (state?: string) => {
    if (!state) return failed ? t.unavailable : t.checking;
    if (state === "connected") return t.connected;
    if (state === "not_configured") return t.notConfigured;
    if (state === "configured") return t.configured;
    if (state === "no_data") return t.noData;
    if (state === "stale") return t.staleStatus;
    return t.unavailable;
  };
  return <section className="dash-system" aria-label={t.system}>
    <strong>{t.system}</strong><div>{values.map(item => <span key={item.label}><i className={item.state === "connected" ? "online" : item.state === "configured" ? "configured" : ""}/>{item.label}: {describe(item.state)}</span>)}</div>
  </section>;
}
