"use client";
import { useEffect, useState } from "react";
import { Sprout } from "lucide-react";
import { dashboardCopy, type DashboardLanguage } from "./dashboard-copy";

export function FarmSelector({ farmId, farmName, language }: { farmId: string; farmName: string; language: DashboardLanguage }) {
  const [farms, setFarms] = useState<{ id: string; name: string }[]>([{ id: farmId, name: farmName }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const t = dashboardCopy[language];
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/farms", { signal: controller.signal, cache: "no-store" }).then(response => {
      if (!response.ok) throw new Error();
      return response.json();
    }).then(body => { if (!controller.signal.aborted && Array.isArray(body.farms)) setFarms(body.farms); }).catch(() => {
      if (!controller.signal.aborted) setError(language === "fil" ? "Hindi makuha ang mga sakahan." : "Could not load farms.");
    });
    return () => controller.abort();
  }, [farmId, language]);
  async function selectFarm(id: string) {
    if (id === farmId) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/farms", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ farmId: id }) });
      if (!response.ok) throw new Error();
      window.location.href = "/";
    } catch {
      setError(language === "fil" ? "Hindi mailipat ang sakahan. Subukan muli." : "Could not switch farms. Try again.");
      setBusy(false);
    }
  }
  return <div className="dash-farm-selector"><label className="dash-farm-label"><Sprout size={15}/><span>{t.selectedFarm}</span><select value={farmId} disabled={busy} onChange={event => void selectFarm(event.target.value)} aria-label={t.selectedFarm}>{farms.some(farm => farm.id === farmId) ? null : <option value={farmId}>{farmName}</option>}{farms.map(farm => <option key={farm.id} value={farm.id}>{farm.name}</option>)}</select></label><a className="dash-add-farm" href="/farms/new">{language === "fil" ? "+ Magdagdag ng sakahan" : "+ Add farm"}</a>{error && <span className="dash-farm-error" role="alert">{error}</span>}<span className="dash-farm-help">{language === "fil" ? "Ang mga bagong resulta, kasama ang mula sa drone, ay ise-save sa napiling sakahan." : "New observations, including drone uploads, are saved to the selected farm."}</span></div>;
}
