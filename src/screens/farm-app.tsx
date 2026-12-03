"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BatteryMedium, CalendarDays, ChartNoAxesCombined, Check, LayoutDashboard, Leaf, LoaderCircle, LogOut, Moon, RefreshCw, ScanLine, Settings, ShieldCheck, Sparkles, Sprout, Sun, TriangleAlert, Video, WifiOff, X, type LucideIcon } from "lucide-react";
import { ADVICE, DAY, dateKey, filteredScans, forecastSummary, riskLevel, summarize } from "@/lib/analytics";
import { CROPS, STATUS_LABELS, cropName, type CropFilter, type FarmData, type HealthStatus, type Page, type Scan } from "@/lib/types";
import { Brand, CropIcon, EmptyState, Modal, RiskBadge } from "@/components/ui";
import { ChartLegend, HealthChart } from "@/components/charts";
import { CameraPanel } from "@/components/camera";
import { FarmMap } from "@/components/farm-map";
import { HistoryView } from "./history-view";
import { SettingsView } from "./settings-view";
import { listLocalUploads, syncLocalUploads } from "@/lib/pending-uploads";

const NAV: { id: Page; label: string; short: string; icon: LucideIcon }[] = [
  { id: "dashboard", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { id: "live", label: "Drone live view", short: "Camera", icon: Video },
  { id: "health", label: "Crop health", short: "Health", icon: Sprout },
  { id: "history", label: "History & predictions", short: "History", icon: ChartNoAxesCombined },
  { id: "settings", label: "Settings", short: "Settings", icon: Settings },
];
const HEAD: Record<Page, [string, string]> = {
  dashboard: ["Dashboard", ""],
  live: ["Drone live view", "See your camera, take photos, and check plants as you fly."],
  health: ["Crop health", "How each crop is doing and what the risk levels mean."],
  history: ["History & predictions", "Past scans and the outlook for the next 7 days."],
  settings: ["Settings", "Your account, camera, and help."],
};
const GENERIC: Partial<Record<HealthStatus, { cause: string; recommendation: string }>> = {
  disease: { cause: "Leaf spots, mildew, and blight spread faster in warm, humid weather or when leaves stay wet.", recommendation: "Remove badly affected leaves, give plants more air, and water at the soil. Ask a local agronomist to confirm before treating." },
  pest: { cause: "Insects that chew or suck sap leave holes, curled leaves, or sticky residue.", recommendation: "Check both sides of the leaves and remove pests by hand where you can. Use approved pest control only after confirming the pest." },
  wilting: ADVICE["Water stress"],
};
function adviceFor(scan: Scan) {
  return ADVICE[scan.disease || ""] || GENERIC[scan.status] || { cause: "No visible signs of stress in this scan.", recommendation: "Keep up your regular field checks." };
}
const shortDate = (value: Date | string) => new Date(typeof value === "string" ? value + "T12:00:00" : value).toLocaleDateString("en-US", { month: "short", day: "numeric" });

function Findings({ items, demo }: { items: Scan[]; demo: boolean }) {
  if (!items.length) return <EmptyState title="No saved problems to check" text="Only saved camera results appear here. Keep checking your crops; the camera may miss signs of trouble."/>;
  return (
    <div>
      {items.map(scan => {
        const advice = adviceFor(scan);
        const local = CROPS.find(c => c.id === scan.crop)?.local;
        return (
          <article className="finding" key={scan.id}>
            <CropIcon crop={scan.crop} size={34}/>
            <div>
              <h3>{cropName(scan.crop)}{local && <small>({local})</small>}<span className={`badge ${scan.status === "disease" ? "badge-red" : "badge-amber"}`}>{STATUS_LABELS[scan.status]}</span></h3>
              <p className="finding-name">{scan.disease || `${STATUS_LABELS[scan.status]} detected`} · {Math.round(scan.confidence)}% confidence</p>
              <dl>
                <div><dt>Possible cause</dt><dd>{advice.cause}</dd></div>
                <div><dt>What to do</dt><dd>{advice.recommendation}</dd></div>
              </dl>
            </div>
          </article>
        );
      })}
      <p className="methodology-note"><ShieldCheck size={16}/><span>{demo ? "These are sample findings for the demo farm. " : ""}AI results are a guide. Check the plant yourself or ask an agronomist before treating.</span></p>
    </div>
  );
}

export default function FarmApp() {
  const [data, setData] = useState<FarmData | null>(null);
  const [error, setError] = useState("");
  const [page, setPage] = useState<Page>("dashboard");
  const [days, setDays] = useState(30);
  const [focus, setFocus] = useState<CropFilter>("all");
  const [dark, setDarkState] = useState(false);
  const [clock, setClock] = useState<Date | null>(null);
  const [online, setOnline] = useState(true);
  const [pendingUploads, setPendingUploads] = useState(0);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [finding, setFinding] = useState<Scan | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [startDate, setStartDate] = useState(() => dateKey(new Date(Date.now() + DAY)));
  const loading = useRef(false);
  const forecastPersisting = useRef(false);
  const forecastAttemptedAt = useRef(0);
  const refreshQueued = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toast = useCallback((text: string, isError = false) => {
    setMessage({ text, error: isError });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setMessage(null), 5000);
  }, []);

  const refresh = useCallback(async () => {
    if (loading.current) { refreshQueued.current = true; return; }
    loading.current = true;
    try {
      const response = await fetch("/api/farm", { cache: "no-store" });
      if (response.status === 401) { window.location.href = "/login"; return; }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setData(result);
      setError("");
      try { localStorage.setItem("lookupdrone-last-farm", JSON.stringify(result)); } catch { /* storage may be disabled or full */ }
      if (!result.user.isDemo && navigator.onLine) {
        const issueDate = dateKey(new Date());
        const forecastStart = dateKey(new Date(Date.now() + DAY));
        const key = `lookupdrone-prediction-snapshot:${result.user.id}`;
        let marker: string[] = [];
        try { marker = localStorage.getItem(key)?.split("|") || []; } catch { /* server snapshotting still works when browser storage is blocked */ }
        const recentAttempt = Date.now() - forecastAttemptedAt.current < 300000 || (marker[0] === issueDate && (marker[1] === "saved" || Date.now() - Number(marker[2]) < 300000));
        if (!recentAttempt && !forecastPersisting.current && forecastSummary(result.scans, forecastStart)) {
          forecastPersisting.current = true;
          forecastAttemptedAt.current = Date.now();
          try { localStorage.setItem(key, `${issueDate}|pending|${Date.now()}`); } catch { /* the in-memory lock still avoids duplicates during this page session */ }
          void fetch("/api/predictions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ issueDate, startDate: forecastStart, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
          }).then(async response => {
            const snapshot = await response.json().catch(() => ({}));
            if (response.ok && snapshot.saved > 0) { try { localStorage.setItem(key, `${issueDate}|saved|${Date.now()}`); } catch { /* optional duplicate-suppression marker */ } }
          }).catch(() => {}).finally(() => { forecastPersisting.current = false; });
        }
      }
    } catch (e) {
      let restored = false;
      try {
        const cached = localStorage.getItem("lookupdrone-last-farm");
        if (cached) { setData(JSON.parse(cached) as FarmData); restored = true; }
      } catch { /* ignore an invalid or unavailable local cache */ }
      setError(restored
        ? "Connection unavailable. Showing the last farm data loaded on this device; it may be out of date."
        : e instanceof Error && e.message ? e.message : "We could not load your farm. Please try again.");
    }
    finally {
      loading.current = false;
      if (refreshQueued.current) {
        refreshQueued.current = false;
        void refresh();
      }
    }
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
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => {});
    void refresh();
    const interval = setInterval(() => void refresh(), 15000);
    setDarkState(localStorage.getItem("look-updrone-theme") === "dark");
    const syncPage = () => {
      const value = new URLSearchParams(window.location.search).get("view");
      setPage(NAV.some(item => item.id === value) ? (value as Page) : "dashboard");
    };
    syncPage();
    window.addEventListener("popstate", syncPage);
    return () => { clearInterval(interval); window.removeEventListener("popstate", syncPage); window.removeEventListener("online", onlineAgain); window.removeEventListener("offline", offlineNow); window.removeEventListener("focus", syncOnFocus); document.removeEventListener("visibilitychange", syncWhenVisible); if (toastTimer.current) clearTimeout(toastTimer.current); };
  }, [refresh]);

  useEffect(() => {
    const userId = data?.user.id;
    if (!userId) return;
    let active = true;
    let busy = false;
    const sync = async () => {
      if (busy) return;
      busy = true;
      try {
        const local = await listLocalUploads(userId);
        if (active) setPendingUploads(local.length);
        if (navigator.onLine && local.length) {
          const result = await syncLocalUploads(userId);
          if (!active) return;
          setPendingUploads(result.remaining);
          if (result.synced) {
            toast(`${result.synced} saved item${result.synced === 1 ? "" : "s"} synced to History.`);
            void refresh();
          }
        }
      } catch { /* Keep local evidence queued and expose the connection status in the banner. */ }
      finally { busy = false; }
    };
    const onlineAgain = () => void sync();
    const queued = () => void sync();
    void sync();
    const interval = setInterval(() => void sync(), 30000);
    window.addEventListener("online", onlineAgain);
    window.addEventListener("lookupdrone-upload-queued", queued);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("online", onlineAgain);
      window.removeEventListener("lookupdrone-upload-queued", queued);
    };
  }, [data?.user.id, refresh, toast]);

  // Fresh detections from a paired Raspberry Pi, while a camera page is open.
  useEffect(() => {
    if (!data || data.user.isDemo || !["dashboard", "live"].includes(page)) return;
    let disposed = false;
    let pending = false;
    const timer = setInterval(async () => {
      if (pending) return;
      pending = true;
      try {
        const response = await fetch("/api/device", { cache: "no-store" });
        if (response.ok) { const result = await response.json(); if (!disposed) setData(current => (current ? { ...current, telemetry: result.telemetry } : current)); }
      } catch { /* keep the last values; stale results are hidden automatically */ }
      finally { pending = false; }
    }, 2000);
    return () => { disposed = true; clearInterval(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.user.id, data?.user.isDemo, page]);

  useEffect(() => { setClock(new Date()); const interval = setInterval(() => setClock(new Date()), 1000); return () => clearInterval(interval); }, []);
  useEffect(() => { document.documentElement.dataset.theme = dark ? "dark" : "light"; }, [dark]);

  function setDark(value: boolean) {
    setDarkState(value);
    document.documentElement.dataset.theme = value ? "dark" : "light";
    try { localStorage.setItem("look-updrone-theme", value ? "dark" : "light"); } catch { /* theme still applies for this session if storage is unavailable */ }
  }
  function navigate(next: Page) {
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
  async function signOut() {
    try {
      const response = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) });
      if (!response.ok) throw new Error();
      try { localStorage.removeItem("lookupdrone-last-farm"); } catch { /* storage may be disabled */ }
      window.location.href = "/login";
    } catch { toast("Could not log out. Please try again.", true); }
  }

  const week = useMemo(() => (data ? filteredScans(data.scans, "all", 7) : []), [data]);
  const cropOverview = useMemo(() => CROPS.map(crop => {
    const rows = week.filter(scan => scan.crop === crop.id);
    const latest = rows[0] || null;
    const hasFlag = rows.some(scan => scan.status === "disease" || scan.status === "pest" || scan.status === "wilting");
    const hasUnclear = rows.some(scan => scan.status === "unknown");
    const state = !rows.length ? "Not checked" : hasFlag ? "Check this crop" : hasUnclear ? "Scan again" : "No issue seen";
    const tone = hasFlag ? "needs-check" : hasUnclear ? "unclear" : rows.length ? "looks-ok" : "not-checked";
    return { crop, latest, state, tone };
  }), [week]);
  const forecast = useMemo(() => (data ? forecastSummary(data.scans, startDate) : null), [data, startDate]);
  const findings = useMemo(() => CROPS.map(c => week.find(s => s.crop === c.id && s.status === "disease") || week.find(s => s.crop === c.id && s.status === "pest") || week.find(s => s.crop === c.id && s.status === "wilting")).filter((s): s is Scan => !!s), [week]);

  const hour = clock?.getHours() ?? 9;
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = data?.user.fullName.split(" ")[0] || "";
  const title = page === "dashboard" ? `${greeting}${firstName ? `, ${firstName}` : ""}!` : HEAD[page][0];
  const subtitle = page === "dashboard" ? (data ? `${data.user.farmName} · Here is how your farm is doing today.` : "Loading your farm…") : HEAD[page][1];
  const initials = data?.user.fullName.split(" ").map(part => part[0]).slice(0, 2).join("").toUpperCase() || "";
  const forecastEnd = new Date(new Date(startDate + "T12:00:00").getTime() + 6 * DAY);
  const battery = data?.telemetry?.battery ?? null;

  const predictionAlert = (withButton: boolean) => (
    <section className={`alert ${forecast && forecast.risk > 10 ? "" : "alert-calm"}`}>
      <Sparkles size={22}/>
      <div>
        <strong>{forecast ? `7-day outlook: ${riskLevel(forecast.risk)} for ${forecast.name.toLowerCase()}` : "No 7-day outlook yet"}</strong>
        <p>{forecast ? `Estimate from past checks. Check the crop yourself to confirm. · ${shortDate(startDate)} – ${shortDate(forecastEnd)}${data?.user.isDemo ? " · sample data" : ""}` : "Check this crop on 7 different days to get an outlook."}</p>
      </div>
      {withButton && <button className="button button-compact" onClick={() => navigate("history")}>View<ArrowRight size={15}/></button>}
    </section>
  );

  return (
    <div className="app">
      <aside className="sidebar">
        <a className="brand-link" href="/" onClick={event => { event.preventDefault(); navigate("dashboard"); }} aria-label="Look UpDrone dashboard"><Brand/></a>
        <nav aria-label="Main navigation">
          {NAV.map(item => (
            <button key={item.id} className={`nav-item ${page === item.id ? "active" : ""}`} onClick={() => navigate(item.id)} aria-current={page === item.id ? "page" : undefined}>
              <item.icon size={21}/>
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
        <header className="page-head">
          <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
          <div className="head-tools">
            <div className="clock" aria-label="Current date and time">
              <CalendarDays size={20}/>
              <div>
                <strong>{clock ? clock.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : "Today"}</strong>
                <span>{clock ? clock.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—"}</span>
              </div>
            </div>
            <button className="icon-button mobile-only" onClick={() => setDark(!dark)} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}>{dark ? <Sun size={20}/> : <Moon size={20}/>}</button>
          </div>
        </header>

        {(!online || pendingUploads > 0) && <div className="offline-banner" role="status">{!online ? <WifiOff size={18}/> : <RefreshCw size={18}/>}<span><strong>{!online ? "You’re offline." : `${pendingUploads} item${pendingUploads === 1 ? "" : "s"} waiting to upload or retry.`}</strong> {!online ? "Saved photos stay on this device and sync when the connection returns. Live detection is unavailable." : "Keep this browser profile open or available until upload and classification retries finish."}</span></div>}

        {error && <div className="error-banner" style={{ marginBottom: 16 }}><TriangleAlert size={18}/><span>{error}{data ? " Showing the last loaded data." : ""}</span><button className="button button-compact" onClick={() => void refresh()}><RefreshCw size={15}/>Try again</button></div>}

        {!data ? (
          !error && <div className="loading"><LoaderCircle size={26} className="spin"/><p>Loading your farm…</p></div>
        ) : (
          <div className="stack">
            {data.user.isDemo && page !== "settings" && <div className="notice"><span>You are looking at a demo farm with sample data.</span><a href="/login?mode=register">Create your own account</a></div>}

            {page === "dashboard" && (
              <>
                <section className="field-check-card">
                  <div className="field-check-icon"><ScanLine size={25}/></div>
                  <div className="field-check-copy">
                    <span className="field-check-eyebrow">TODAY’S CROP CHECK</span>
                    <h2>Check a crop</h2>
                    <p>Choose a crop. Keep one leaf clear in the drone camera view. Save the result.</p>
                    <span className="field-check-crop">{data.settings.selectedCrop === "all" ? "Choose a crop before scanning" : `${cropName(data.settings.selectedCrop)} · ${CROPS.find(c => c.id === data.settings.selectedCrop)?.local || ""}`}</span>
                  </div>
                  <button className="button button-primary field-check-button" onClick={() => navigate("live")}><Video size={17}/>Start check<ArrowRight size={16}/></button>
                </section>
                <section className="panel dashboard-monitoring">
                  <div className="panel-heading">
                    <div><div className="heading-with-icon"><Leaf size={20}/><h2>Crop monitoring</h2></div><p>Your crop checks from the last 7 days.</p></div>
                    <div className="dashboard-monitoring-actions"><button className="text-button" onClick={() => navigate("health")}>View crop health<ArrowRight size={15}/></button></div>
                  </div>
                  <div className="home-crop-list">
                    {cropOverview.map(({ crop, latest, state, tone }) => (
                      <div className="home-crop-row" key={crop.id}>
                        <CropIcon crop={crop.id} size={28}/>
                        <div className="home-crop-detail">
                          <strong>{crop.name}<small>{crop.local}</small></strong>
                          <span>{latest ? `Last checked ${shortDate(latest.capturedAt)}` : "No checks in the last 7 days"}</span>
                        </div>
                        <span className={`home-crop-state ${tone}`}>{state}</span>
                      </div>
                    ))}
                  </div>
                  <p className="dashboard-data-note">“No issue seen” means no problem appeared in the saved checks. Keep checking your crops.</p>
                </section>
                <CameraPanel data={data} crop={data.settings.selectedCrop} onCropChange={changeCrop} onOpen={() => navigate("live")} onRefresh={refresh} toast={toast} compact/>
                <section className="panel">
                  <div className="panel-heading"><div className="heading-with-icon"><ScanLine size={20}/><h2>Problems to check</h2></div><button className="text-button" onClick={() => navigate("health")}>Crop health<ArrowRight size={15}/></button></div>
                  <Findings items={findings} demo={data.user.isDemo}/>
                </section>
                {predictionAlert(true)}
              </>
            )}

            {page === "live" && (
              <div className="grid-2">
                <CameraPanel data={data} crop={data.settings.selectedCrop} onCropChange={changeCrop} onRefresh={refresh} toast={toast}/>
                <div className="stack">
                  <section className="panel battery">
                    <BatteryMedium size={30}/>
                    <div><small>Drone battery{data.user.isDemo ? " (sample)" : ""}</small><strong>{battery === null ? "No data yet" : `${Math.round(battery)}%`}</strong></div>
                    {battery !== null && <div className="progress" role="img" aria-label={`Battery ${Math.round(battery)} percent`}><span style={{ width: `${battery}%`, background: battery < 25 ? "#d9534a" : "#3c9a62" }}/></div>}
                  </section>
                  <FarmMap data={data} scans={filteredScans(data.scans, "all", 30)}/>
                </div>
              </div>
            )}

            {page === "health" && (
              <>
                <div className="toolbar">
                  <p>Tap a crop to show only that crop in the chart.</p>
                  <select className="plain-select" aria-label="Time range" value={days} onChange={event => setDays(Number(event.target.value))}>
                    <option value={7}>Last 7 days</option>
                    <option value={30}>Last 30 days</option>
                    <option value={90}>Last 90 days</option>
                  </select>
                </div>
                <div className="grid-3">
                  {CROPS.map(c => {
                    const summary = summarize(filteredScans(data.scans, c.id, days));
                    return (
                      <button key={c.id} className={`panel crop-card ${focus === c.id ? "selected" : ""}`} onClick={() => setFocus(focus === c.id ? "all" : c.id)} aria-pressed={focus === c.id}>
                        <span className="crop-card-top"><CropIcon crop={c.id} size={36}/><span><span className="crop-title">{c.name}</span><span className="crop-local">{c.local}</span></span></span>
                        <span className="crop-score">{summary.total ? `${summary.health}%` : "—"}<small>healthy</small></span>
                        <span className="progress"><span style={{ width: `${summary.health}%`, background: c.color }}/></span>
                        <span className="crop-card-foot"><span>{summary.total.toLocaleString()} scans</span>{summary.total ? <RiskBadge risk={riskLevel(100 - summary.health)}/> : <span className="badge badge-neutral">No scans yet</span>}</span>
                      </button>
                    );
                  })}
                </div>
                <section className="panel">
                  <div className="panel-heading"><div><h2>Health over time</h2><p>Share of healthy scans each day. Higher is better.</p></div><ChartLegend/></div>
                  <div className="panel-body"><HealthChart scans={data.scans} days={days} crop={focus} large/></div>
                </section>
                <section className="panel">
                  <div className="panel-heading"><div><h2>Risk levels</h2><p>Based on the share of scans that are not healthy (wilting, disease, or pest).</p></div></div>
                  <div className="threshold-grid">
                    <div className="threshold low"><span>Low risk</span><strong>0–10%</strong><p>Normal. Keep up your regular checks.</p></div>
                    <div className="threshold moderate"><span>Moderate risk</span><strong>Above 10–25%</strong><p>Look at the flagged plants and watch for changes.</p></div>
                    <div className="threshold high"><span>High risk</span><strong>Above 25%</strong><p>Check the field soon and ask a crop specialist.</p></div>
                  </div>
                  <p className="methodology-note"><ShieldCheck size={16}/><span>These levels are a simple rule for this study, not official farming thresholds. Unknown results are not counted.</span></p>
                </section>
                <section className="panel">
                  <div className="panel-heading"><div className="heading-with-icon"><ScanLine size={20}/><h2>AI disease detection</h2></div><span className="badge badge-neutral">Last 7 days</span></div>
                  <Findings items={findings} demo={data.user.isDemo}/>
                </section>
              </>
            )}

            {page === "history" && (
              <>
                {predictionAlert(false)}
                <div><HistoryView data={data} scans={data.scans} startDate={startDate} onStartDate={setStartDate} onSelect={setFinding} onRefresh={refresh} toast={toast}/></div>
              </>
            )}

            {page === "settings" && <SettingsView data={data} refresh={refresh} toast={toast} dark={dark} setDark={setDark} onLogout={() => setLogoutOpen(true)}/>}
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
