"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Check, LoaderCircle, LogOut, Moon, RefreshCw, Sun, TriangleAlert, WifiOff, X } from "lucide-react";
import { DAY, dateKey, filteredScans, forecastSummary } from "@/lib/analytics";
import { CROPS, STATUS_LABELS, cropName, type CropFilter, type Page, type Scan } from "@/lib/types";
import type { DashboardLanguage } from "@/components/dashboard/dashboard-copy";
import { adviceFor } from "@/lib/advice";
import { ScanDetail } from "@/components/scan-detail";
import { Brand, Modal } from "@/components/ui";
import { PredictionAlert } from "@/components/prediction-alert";
import { useFarmData } from "@/data/use-farm-data";
import { usePendingUploads } from "@/data/use-pending-uploads";
import { useDeviceTelemetry } from "@/data/use-device-telemetry";
import { NAV, HEAD } from "./app-nav";
import { DashboardScreen } from "./dashboard-screen";
import { MonitoringSetup } from "./monitoring-setup";
import { LiveScreen } from "./live-screen";
import { HealthScreen } from "./health-screen";
import { FieldTrackerScreen } from "./field-tracker-screen";
import { FollowUpsScreen } from "./follow-ups-screen";
import { MyFarmsScreen } from "./my-farms-screen";
import { HistoryView } from "./history-view";
import { SettingsView } from "./settings-view";

export default function FarmApp() {
  const { data, setData, error, refresh } = useFarmData();
  const [page, setPage] = useState<Page>("dashboard");
  const [days, setDays] = useState(30);
  const [focus, setFocus] = useState<CropFilter>("all");
  const [language, setLanguage] = useState<DashboardLanguage>("en");
  const [dark, setDarkState] = useState(false);
  const [clock, setClock] = useState<Date | null>(null);
  const [online, setOnline] = useState(true);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [finding, setFinding] = useState<Scan | null>(null);
  const [focusedScanId, setFocusedScanId] = useState<string | null>(null);
  const [trackField, setTrackField] = useState(false);
  const [autoCapture, setAutoCapture] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [startDate, setStartDate] = useState(() => dateKey(new Date(Date.now() + DAY)));
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toast = useCallback((text: string, isError = false) => {
    setMessage({ text, error: isError });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setMessage(null), 5000);
  }, []);

  useEffect(() => {
    setOnline(navigator.onLine);
    const onlineAgain = () => { setOnline(true); void refresh(); };
    const offlineNow = () => setOnline(false);
    const syncWhenVisible = () => { if (document.visibilityState === "visible" && navigator.onLine) void refresh(); };
    const syncOnFocus = () => { if (navigator.onLine) void refresh(); };
    window.addEventListener("online", onlineAgain);
    window.addEventListener("offline", offlineNow);
    window.addEventListener("focus", syncOnFocus);
    document.addEventListener("visibilitychange", syncWhenVisible);
    const isDevPreview = process.env.NODE_ENV === "development" && (window.location.hostname.endsWith(".e2b.app") || window.location.hostname.endsWith(".arena.site"));
    if ("serviceWorker" in navigator && !isDevPreview) void navigator.serviceWorker.register("/sw.js").catch(() => {});
    void refresh();
    const interval = setInterval(() => void refresh(), 15000);
    setDarkState(localStorage.getItem("look-updrone-theme") === "dark");
    const syncPage = () => {
      const value = new URLSearchParams(window.location.search).get("view");
      setPage((value === "live" || NAV.some(item => item.id === value)) ? (value as Page) : "dashboard");
    };
    syncPage();
    window.addEventListener("popstate", syncPage);
    return () => { clearInterval(interval); window.removeEventListener("popstate", syncPage); window.removeEventListener("online", onlineAgain); window.removeEventListener("offline", offlineNow); window.removeEventListener("focus", syncOnFocus); document.removeEventListener("visibilitychange", syncWhenVisible); if (toastTimer.current) clearTimeout(toastTimer.current); };
  }, [refresh]);

  const pendingUploads = usePendingUploads(data?.user.id, refresh, toast);
  useDeviceTelemetry(data, setData, page);

  useEffect(() => { setClock(new Date()); const interval = setInterval(() => setClock(new Date()), 1000); return () => clearInterval(interval); }, []);
  useEffect(() => { document.documentElement.dataset.theme = dark ? "dark" : "light"; }, [dark]);
  useEffect(() => { if (page === "live" && trackField) { document.getElementById("field-map")?.scrollIntoView({ behavior: "smooth", block: "start" }); setTrackField(false); } }, [page, trackField]);

  function setDark(value: boolean) {
    setDarkState(value);
    document.documentElement.dataset.theme = value ? "dark" : "light";
    try { localStorage.setItem("look-updrone-theme", value ? "dark" : "light"); } catch { /* theme still applies for this session if storage is unavailable */ }
  }
  function navigate(next: Page) {
    if (next !== "live") setAutoCapture(false);
    setPage(next);
    window.history.pushState({}, "", next === "dashboard" ? "/" : `/?view=${next}`);
    window.scrollTo({ top: 0 });
  }
  async function changeCrop(next: CropFilter) {
    if (!data) return;
    const previous = data.settings.selectedCrop;
    const apply = (value: CropFilter) => setData(current => (current ? { ...current, settings: { ...current.settings, selectedCrop: value } } : current));
    apply(next);
    try {
      const response = await fetch("/api/farm", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ selectedCrop: next }) });
      if (!response.ok) throw new Error((await response.json()).error);
    } catch (e) { apply(previous); toast(e instanceof Error && e.message ? e.message : "Could not change the crop.", true); }
  }
  async function beginMonitoring(farmId: string, crop: Exclude<CropFilter, "all">) {
    try {
      for (const [url, body] of [["/api/farms", { farmId }], ["/api/farm", { selectedCrop: crop }]] as const) {
        const response = await fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "Could not save monitoring settings.");
      }
      const response = await fetch("/api/farm", { cache: "no-store" });
      if (!response.ok) throw new Error("Could not load the selected field.");
      const updated = await response.json();
      if (updated.user.farmId !== farmId || updated.settings.selectedCrop !== crop) throw new Error("The selected field or crop could not be confirmed.");
      setData(updated);
      setAutoCapture(true);
      navigate("live");
      return true;
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not open monitoring.", true);
      void refresh();
      return false;
    }
  }
  async function signOut() {
    try {
      const response = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) });
      if (!response.ok) throw new Error();
      try { localStorage.removeItem("lookupdrone-last-farm"); if (data) for (const key of Object.keys(localStorage)) if (key.startsWith(`lookupdrone-dashboard:${data.user.id}:`)) localStorage.removeItem(key); } catch { /* storage may be disabled */ }
      window.location.href = "/login";
    } catch { toast("Could not log out. Please try again.", true); }
  }

  const week = useMemo(() => (data ? filteredScans(data.scans, "all", 7) : []), [data]);
  const forecast = useMemo(() => (data ? forecastSummary(data.scans, startDate) : null), [data, startDate]);
  const findings = useMemo(() => CROPS.map(c => week.find(s => s.crop === c.id && s.status === "disease") || week.find(s => s.crop === c.id && s.status === "pest") || week.find(s => s.crop === c.id && s.status === "wilting")).filter((s): s is Scan => !!s), [week]);
  const followUpCount = useMemo(() => data ? data.scans.filter(s => s.status === "wilting" || s.status === "disease" || s.status === "pest").length : 0, [data]);

  const hour = clock?.getHours() ?? 9;
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = data?.user.fullName.split(" ")[0] || "";
  const title = page === "dashboard" ? `${greeting}${firstName ? `, ${firstName}` : ""}!` : HEAD[page][0];
  const subtitle = page === "dashboard" ? (data ? `${data.user.farmName} · Here is how your farm is doing today.` : "Loading your farm…") : HEAD[page][1];
  const initials = data?.user.fullName.split(" ").map(part => part[0]).slice(0, 2).join("").toUpperCase() || "";
  const forecastEnd = new Date(new Date(startDate + "T12:00:00").getTime() + 6 * DAY);

  return (
    <div className={`app${page === "dashboard" ? " dashboard-active" : ""}`}>
      <aside className="sidebar">
        <a className="brand-link" href="/" onClick={event => { event.preventDefault(); navigate("dashboard"); }} aria-label="Look UpDrone dashboard"><Brand/></a>
        <nav aria-label="Main navigation">
          {NAV.map(item => (
            <button key={item.id} className={`nav-item ${(page === item.id || (item.id === "monitor" && page === "live")) ? "active" : ""}`} onClick={() => navigate(item.id)} aria-current={(page === item.id || (item.id === "monitor" && page === "live")) ? "page" : undefined}>
              <item.icon size={21}/>
              {item.id === "follow-ups" && followUpCount > 0 && <span className="nav-badge">{followUpCount}</span>}
              <span className="nav-long">{item.label}</span>
              <span className="nav-short">{item.short}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          {data && <div className="who"><span className="avatar">{initials}</span><div><strong>{data.user.fullName}</strong><small>{data.user.farmName}</small></div></div>}
          <button className="side-action" onClick={() => setDark(!dark)}>{dark ? <Sun size={19}/> : <Moon size={19}/>}{dark ? "Light mode" : "Dark mode"}</button>
          <button className="side-action" onClick={() => setLogoutOpen(true)}><LogOut size={19}/>Log out</button>
        </div>
      </aside>

      <main className="main">
        {page !== "dashboard" && page !== "monitor" && <header className="page-head">
          <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
          <div className="head-tools">
            <div className="clock" aria-label={language === "fil" ? "Kasalukuyang petsa at oras" : "Current date and time"}>
              <CalendarDays size={20}/>
              <div>
                <strong>{clock ? clock.toLocaleDateString(language === "fil" ? "fil-PH" : "en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : "Today"}</strong>
                <span>{clock ? clock.toLocaleTimeString(language === "fil" ? "fil-PH" : "en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—"}</span>
              </div>
            </div>
            <div role="group" aria-label={language === "fil" ? "Wika" : "Language"}>
              <button type="button" aria-pressed={language === "en"} onClick={() => setLanguage("en")} style={{ padding: "2px 8px", fontSize: 12, border: "1px solid var(--line)", borderRadius: 4, background: language === "en" ? "var(--surface)" : "transparent", cursor: "pointer" }}>EN</button>
              <span style={{ fontSize: 11, color: "var(--muted)", margin: "0 4px" }}> / </span>
              <button type="button" aria-pressed={language === "fil"} onClick={() => setLanguage("fil")} style={{ padding: "2px 8px", fontSize: 12, border: "1px solid var(--line)", borderRadius: 4, background: language === "fil" ? "var(--surface)" : "transparent", cursor: "pointer" }}>FIL</button>
            </div>
            <button className="icon-button mobile-only" onClick={() => setDark(!dark)} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}>{dark ? <Sun size={20}/> : <Moon size={20}/>}</button>
          </div>
        </header>}

        {(!online || pendingUploads > 0) && <div className="offline-banner" role="status">{!online ? <WifiOff size={18}/> : <RefreshCw size={18}/>}<span><strong>{!online ? "You’re offline." : `${pendingUploads} item${pendingUploads === 1 ? "" : "s"} waiting to upload or retry.`}</strong> {!online ? "Saved photos stay on this device and sync when the connection returns. Live detection is unavailable." : "Keep this browser profile open or available until upload and classification retries finish."}</span></div>}

        {error && <div className="error-banner" style={{ marginBottom: 16 }}><TriangleAlert size={18}/><span>{error}{data ? " Showing the last loaded data." : ""}</span><button className="button button-compact" onClick={() => void refresh()}><RefreshCw size={15}/>Try again</button></div>}

        {!data ? (
          !error && <div className="loading"><LoaderCircle size={26} className="spin"/><p>Loading your farm…</p></div>
        ) : (
          <div className="stack">
            {data.user.isDemo && page !== "settings" && <div className="notice"><span>You are looking at a demo farm with sample data.</span><a href="/login?mode=register">Create your own account</a></div>}

            {page === "dashboard" && <DashboardScreen data={data} navigate={navigate} onStartMonitoring={() => navigate("monitor")} onTrackField={() => { setTrackField(true); navigate("live"); }} onSelect={setFinding} clock={clock}/>}

            {page === "monitor" && <MonitoringSetup data={data} onBack={() => navigate("dashboard")} onBegin={beginMonitoring}/>}

            {page === "tracker" && <FieldTrackerScreen data={data} language={language} focusedScanId={focusedScanId} onClearFocus={() => setFocusedScanId(null)} onSelectFarm={async farmId => { await fetch("/api/farms", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ farmId }) }); void refresh(); }}/>}

            {page === "live" && <LiveScreen data={data} language={language} changeCrop={changeCrop} refresh={refresh} toast={toast} autoCapture={autoCapture}/>}

            {page === "health" && (
              <HealthScreen
                data={data}
                language={language}
                onLocateScan={scan => {
                  setFocusedScanId(scan.id);
                  navigate("tracker");
                }}
              />
            )}

            {page === "history" && (
              <div><HistoryView data={data} scans={data.scans} startDate={startDate} language={language} onStartDate={setStartDate} onSelect={setFinding} onRefresh={refresh} toast={toast}/></div>
            )}

            {page === "follow-ups" && (
              <FollowUpsScreen
                data={data}
                language={language}
                onLocateScan={scan => {
                  setFocusedScanId(scan.id);
                  navigate("tracker");
                }}
              />
            )}

            {page === "farms" && <MyFarmsScreen data={data} language={language}/>}

            {page === "settings" && <SettingsView data={data} refresh={refresh} toast={toast} dark={dark} setDark={setDark} onLogout={() => setLogoutOpen(true)} language={language}/>}
          </div>
        )}
      </main>

      {message && (
        <div className={`toast ${message.error ? "toast-error" : ""}`} role="status">
          {message.error ? <TriangleAlert size={18}/> : <Check size={18}/>}
          <span>{message.text}</span>
          <button aria-label="Dismiss message" onClick={() => setMessage(null)}><X size={16}/></button>
        </div>
      )}

      {logoutOpen && (
        <Modal title="Log out?" onClose={() => setLogoutOpen(false)}>
          <p className="modal-text">{data?.user.isDemo ? "The demo farm is not saved. You can open a new demo any time." : "Your scans and photos stay saved for next time."}</p>
          <div className="modal-footer">
            <button className="button" onClick={() => setLogoutOpen(false)}>Stay</button>
            <button className="button button-primary" onClick={() => void signOut()}><LogOut size={17}/>Log out</button>
          </div>
        </Modal>
      )}

      {finding && (
        <Modal title={`${cropName(finding.crop)} · ${finding.disease || STATUS_LABELS[finding.status]}`} onClose={() => setFinding(null)}>
          {finding.captureId && <img className="finding-evidence" src={`/api/captures?id=${finding.captureId}`} alt={`Image for ${cropName(finding.crop)} scan`} />}
          <p className="modal-text">{STATUS_LABELS[finding.status]} · {Math.round(finding.confidence)}% confidence · {new Date(finding.capturedAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
          {finding.latitude !== null && finding.longitude !== null ? (
            <button
              type="button"
              className="button button-compact button-primary"
              style={{ marginTop: 10 }}
              onClick={() => {
                setFocusedScanId(finding.id);
                setFinding(null);
                navigate("tracker");
              }}
            >
              View on Field Tracker
            </button>
          ) : (
            <p className="modal-text" style={{ marginTop: 8, color: "var(--muted)" }}>
              No GPS coordinates recorded for this observation.
            </p>
          )}
          <dl className="detail-list">
            <div><dt>Possible cause</dt><dd>{adviceFor(finding).cause}</dd></div>
            <div><dt>What to do</dt><dd>{adviceFor(finding).recommendation}</dd></div>
          </dl>
          <div className="modal-footer">
            <p>{finding.source === "demo" ? "Sample finding for the demo farm." : "Confirm in the field before treating."}</p>
            <button className="button button-primary" onClick={() => setFinding(null)}>Close</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
