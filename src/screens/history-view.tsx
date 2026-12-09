"use client";
import { useState } from "react";
import { CalendarDays, Camera, ChevronLeft, ChevronRight, Clock3, Download, Info, Play, Trash2, TrendingUp } from "lucide-react";
import { DAY, dateKey, evaluateSavedForecasts } from "@/lib/analytics";
import type { Capture, FarmData, Scan } from "@/lib/types";
import type { DashboardLanguage } from "@/components/dashboard/dashboard-copy";
import { ChartLegend, HealthChart } from "@/components/charts";
import { EmptyState, Modal } from "@/components/ui";
import { ScanTable } from "@/components/scan-table";
import { FieldReport } from "@/components/field-report";
export function HistoryView({ data, scans, startDate, language, onStartDate, onSelect, onRefresh, toast }: { data: FarmData; scans: Scan[]; startDate: string; language: DashboardLanguage; onStartDate: (date: string) => void; onSelect: (scan: Scan) => void; onRefresh?: () => void; toast?: (message: string, error?: boolean) => void }) {
  const [tab, setTab] = useState("history"); const [media, setMedia] = useState<Capture | null>(null); const [confirming, setConfirming] = useState(false); const [deleting, setDeleting] = useState(false); const [months, setMonths] = useState(90); const [calendarOpen, setCalendarOpen] = useState(false);
  const [month, setMonth] = useState(new Date(new Date(startDate).getFullYear(), new Date(startDate).getMonth(), 1));
  const min = dateKey(new Date(new Date().getTime() + DAY)); const max = dateKey(new Date(new Date().getTime() + 30 * DAY));
  const validation = evaluateSavedForecasts(data.predictions || [], scans, Intl.DateTimeFormat().resolvedOptions().timeZone);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate(); const offset = month.getDay();
  async function deleteScans(ids: string[]) {
    try {
      const response = await fetch("/api/scans", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not delete. Please try again.");
      toast?.(result.deleted === 1 ? "Record deleted." : `${result.deleted} records deleted.`);
      onRefresh?.();
      return true;
    } catch (e) { toast?.(e instanceof Error && e.message ? e.message : "Could not delete. Please try again.", true); return false; }
  }
  async function deleteMedia() {
    if (!media) return;
    const kind = media.type === "capture" ? "Photo" : "Recording";
    setDeleting(true);
    try {
      const response = await fetch(`/api/captures?id=${media.id}`, { method: "DELETE" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not delete. Please try again.");
      setMedia(null); setConfirming(false);
      toast?.(`${kind} deleted.`);
      onRefresh?.();
    } catch (e) { toast?.(e instanceof Error && e.message ? e.message : "Could not delete. Please try again.", true); }
    finally { setDeleting(false); }
  }
  return <><section className="panel history-records"><div className="panel-heading"><div className="tabs"><button className={tab === "history" ? "active" : ""} onClick={() => setTab("history")}>Scan history<span>{scans.length}</span></button><button className={tab === "media" ? "active" : ""} onClick={() => setTab("media")}>Saved captures<span>{data.captures.length}</span></button></div></div>{tab === "history" ? <ScanTable scans={scans} onSelect={onSelect} onDelete={deleteScans}/> : data.captures.length ? <div className="media-grid">{data.captures.map(capture => <button className="media-card" key={capture.id} onClick={() => setMedia(capture)}><div className="media-thumbnail">{capture.type === "capture" ? <img src={`/api/captures?id=${capture.id}`} alt="Saved crop camera capture"/> : <><video src={`/api/captures?id=${capture.id}`} preload="metadata"/><span className="play-icon"><Play size={22}/></span></>}{capture.isDemo && <span className="badge">Demo</span>}</div><div><strong>{capture.type === "capture" ? <Camera size={14}/> : <Play size={14}/>} {capture.type === "capture" ? "Field snapshot" : "Camera recording"}</strong><small>{new Date(capture.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</small></div></button>)}</div> : <EmptyState title="A little perspective, saved" text="Capture a snapshot or record a short clip from Drone live view. Your saved media will appear here."/>}</section>{media && <Modal title={media.type === "capture" ? "Field snapshot" : "Camera recording"} onClose={() => { setMedia(null); setConfirming(false); }} wide><div className="media-preview">{media.type === "capture" ? <img src={`/api/captures?id=${media.id}`} alt="Saved crop observation"/> : <video src={`/api/captures?id=${media.id}`} controls autoPlay/>}</div><div className="modal-footer"><p>{confirming ? (media.type === "capture" ? "Delete this photo? This cannot be undone." : "Delete this recording? This cannot be undone.") : <>{media.isDemo ? "Demo camera capture · " : "Camera capture · "}{new Date(media.createdAt).toLocaleString()}</>}</p><div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{confirming ? <><button className="button" onClick={() => setConfirming(false)} disabled={deleting}>Keep it</button><button className="button button-danger" onClick={() => void deleteMedia()} disabled={deleting}><Trash2 size={15}/>{deleting ? "Deleting…" : "Yes, delete"}</button></> : <><button className="button button-danger" onClick={() => setConfirming(true)}><Trash2 size={15}/>Delete</button><a className="button button-primary" href={`/api/captures?id=${media.id}`} download={`look-updrone-${media.id}.${media.type === "capture" ? "jpg" : "webm"}`}><Download size={15}/>Download</a></>}</div></div></Modal>}</>;
}
