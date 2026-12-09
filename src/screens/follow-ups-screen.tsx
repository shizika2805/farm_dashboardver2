"use client";

import { useMemo, useState } from "react";
import { Calendar, CheckCircle2, Clock, Edit, MapPin, Play, RefreshCw } from "lucide-react";
import { STATUS_COLORS, cropName, type FarmData, type HealthStatus, type Scan } from "@/lib/types";
import type { DashboardLanguage } from "@/components/dashboard/dashboard-copy";

type FollowUpStatus = "upcoming" | "due" | "overdue" | "completed";

interface FollowUp {
  id: string;
  scanId: string;
  scheduledDate: string;
  status: FollowUpStatus;
  createdAt: string;
}

const FOLLOW_UP_STATUS_LABELS: Record<DashboardLanguage, Record<FollowUpStatus, string>> = {
  en: { upcoming: "Upcoming", due: "Due", overdue: "Overdue", completed: "Completed" },
  fil: { upcoming: "Darating", due: "Ngayong araw", overdue: "Nakalipas", completed: "Natapos" },
};

const ACTION_LABELS: Record<DashboardLanguage, Record<string, string>> = {
  en: {
    schedule: "Schedule reminder",
    reschedule: "Change date",
    complete: "Mark done",
    viewTracker: "View on map",
    addNew: "Add new reminder",
  },
  fil: {
    schedule: "I-schedule ang papaalala",
    reschedule: "Baguhin petsa",
    complete: "Markahin bilang tapos",
    viewTracker: "Tingnan sa mapa",
    addNew: "Magdagdag ng bagong papaalala",
  },
};

function conditionLabels(language: DashboardLanguage): Record<HealthStatus, string> {
  return language === "fil"
    ? { healthy: "Malusog", wilting: "Nalalanta", disease: "Posibleng sakit", pest: "Posibleng peste", unknown: "Hindi tiyak" }
    : { healthy: "Healthy", wilting: "Wilting", disease: "Possible Disease", pest: "Possible Pest", unknown: "Unknown" };
}

function todayKey(): string { return new Date().toISOString().slice(0, 10); }

function computeStatus(scheduledDate: string, storedStatus: FollowUpStatus): FollowUpStatus {
  if (storedStatus === "completed") return "completed";
  const today = todayKey();
  if (scheduledDate < today) return "overdue";
  if (scheduledDate === today) return "due";
  return "upcoming";
}

interface Props {
  data: FarmData;
  language: DashboardLanguage;
  onLocateScan: (scan: Scan) => void;
}

export function FollowUpsScreen({ data, language, onLocateScan }: Props) {
  const t = ACTION_LABELS[language];
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [scheduleScanId, setScheduleScanId] = useState<string | null>(null);
  const [scheduleDate, setScheduleDate] = useState<string>("");

  const attentionScans = useMemo(() =>
    data.scans.filter(s => s.status === "wilting" || s.status === "disease" || s.status === "pest"),
    [data.scans]);

  const scheduledIds = useMemo(() => new Set(followUps.map(f => f.scanId)), [followUps]);
  const scansWithoutFollowUp = useMemo(() => attentionScans.filter(s => !scheduledIds.has(s.id)), [attentionScans, scheduledIds]);

  const computed = useMemo(() => {
    return followUps.map(f => {
      const scan = data.scans.find(s => s.id === f.scanId);
      return { ...f, scan, displayStatus: computeStatus(f.scheduledDate, f.status) };
    });
  }, [followUps, data.scans]);

  const counts = useMemo(() => {
    const c: Record<FollowUpStatus, number> = { upcoming: 0, due: 0, overdue: 0, completed: 0 };
    computed.forEach(f => { c[f.displayStatus]++; });
    return c;
  }, [computed]);

  const totalTracked = counts.upcoming + counts.due + counts.overdue + counts.completed;
  const progress = totalTracked > 0 ? Math.round((counts.completed / totalTracked) * 100) : 0;

  const scheduleFollowUp = (scan: Scan) => { setScheduleScanId(scan.id); setScheduleDate(""); };

  const saveSchedule = () => {
    if (!scheduleScanId || !scheduleDate) return;
    setFollowUps(prev => [...prev, {
      id: `fu-${Date.now()}`,
      scanId: scheduleScanId,
      scheduledDate: scheduleDate,
      status: "upcoming",
      createdAt: new Date().toISOString(),
    }]);
    setScheduleScanId(null);
    setScheduleDate("");
  };

  const markCompleted = (id: string) =>
    setFollowUps(prev => prev.map(f => f.id === id ? { ...f, status: "completed" } : f));

  const removeFollowUp = (id: string) =>
    setFollowUps(prev => prev.filter(f => f.id !== id));

  const scanFor = (id: string) => data.scans.find(s => s.id === id);

  const statusInfo = (status: FollowUpStatus) => {
    const labels = FOLLOW_UP_STATUS_LABELS[language];
    const colors: Record<FollowUpStatus, string> = {
      upcoming: STATUS_COLORS.wilting,
      due: STATUS_COLORS.disease,
      overdue: "#b91c1c",
      completed: STATUS_COLORS.healthy,
    };
    return { label: labels[status], color: colors[status] };
  };

  const locale = language === "fil" ? "fil-PH" : "en-US";
  const fmtDate = (d: string) => new Date(d).toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingBottom: 80 }}>
      <header className="page-head" style={{ padding: "16px 24px 0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600, color: "var(--text)" }}>{language === "en" ? "Reminder" : "Papaalala"}</h1>
            <p style={{ margin: 4, fontSize: 14, color: "var(--muted)" }}>{language === "en" ? "Track and schedule follow-up visits for areas needing re-check." : "Itala ang mga pagpunta ng follow-up sa mga lugar na kailangang suriing muli."}</p>
          </div>
        </div>
      </header>

      {/* Top bar: counts + add new */}
      <section className="panel" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: 13, color: "var(--muted)" }}>
            {counts.upcoming} upcoming · {counts.due} due · {counts.overdue} overdue · {counts.completed} done
          </span>
          {scansWithoutFollowUp.length > 0 && (
            <button
              type="button"
              onClick={() => scheduleFollowUp(scansWithoutFollowUp[0])}
              className="button button-primary"
              style={{ padding: "10px 16px", fontSize: 13 }}
            >
              <Play size={14} /> {t.schedule}
            </button>
          )}
        </div>

        {/* Quick schedule row */}
        {scansWithoutFollowUp.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 8, marginTop: 8 }}>
            {scansWithoutFollowUp.map(scan => {
              const labels = conditionLabels(language);
              return (
                <button
                  key={scan.id}
                  type="button"
                  onClick={() => scheduleFollowUp(scan)}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                    padding: 10,
                    border: "1px solid var(--line)",
                    borderRadius: 8,
                    background: "var(--bg)",
                    cursor: "pointer",
                    textAlign: "left",
                    fontSize: 13,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ width: 10, height: 10, borderRadius: "50%", background: STATUS_COLORS[scan.status], display: "inline-block" }} />
                    <strong style={{ fontSize: 13 }}>{cropName(scan.crop)}</strong>
                  </div>
                  <span style={{ fontSize: 11, color: "var(--muted)" }}>{labels[scan.status]}</span>
                  <span style={{ fontSize: 10, color: "var(--muted)" }}>{fmtDate(scan.capturedAt)}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Date picker (inline) */}
      {scheduleScanId && (
        <section className="panel" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 8, background: "var(--soft)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Calendar size={16} />
            <span style={{ fontWeight: 600, fontSize: 14 }}>{language === "en" ? "Choose date" : "Piliin petsa"}</span>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input
              type="date"
              value={scheduleDate}
              onChange={e => setScheduleDate(e.target.value)}
              min={todayKey()}
              style={{ padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, background: "var(--bg)", flex: 1 }}
            />
            <button type="button" onClick={saveSchedule} disabled={!scheduleDate} className="button button-primary">
              {language === "en" ? "Confirm" : "Kumpirmahin"}
            </button>
            <button type="button" onClick={() => { setScheduleScanId(null); setScheduleDate(""); }} className="button button-compact">
              {language === "en" ? "Cancel" : "Kanselahin"}
            </button>
          </div>
        </section>
      )}

      {/* Overdue + Due section (needs attention now) */}
      <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {(counts.overdue > 0 || counts.due > 0) && (
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", color: "#b91c1c", paddingLeft: 2 }}>
            {language === "en" ? "Needs attention now" : "Kailangang punan ngayon"}
          </div>
        )}
        {computed
          .filter(f => f.displayStatus === "overdue" || f.displayStatus === "due")
          .map(followUp => {
            const scan = scanFor(followUp.scanId);
            if (!scan) return null;
            const labels = conditionLabels(language);
            const info = statusInfo(followUp.displayStatus);
            return (
              <article
                key={followUp.id}
                className="panel"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "14px 18px",
                  borderLeft: `4px solid ${info.color}`,
                  background: followUp.displayStatus === "overdue" ? "var(--danger-soft)" : "var(--bg)",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1, minWidth: 220 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <strong style={{ fontSize: 15 }}>{cropName(scan.crop)}</strong>
                    <span style={{ fontSize: 11, fontWeight: 600, color: info.color, textTransform: "uppercase", letterSpacing: "0.5px" }}>{info.label}</span>
                  </div>
                  <span style={{ fontSize: 12, color: "var(--muted)" }}>{labels[scan.status]} · {fmtDate(scan.capturedAt)}</span>
                  {scan.latitude !== null && scan.longitude !== null && (
                    <span style={{ fontSize: 11, color: "var(--muted)" }}>GPS: {scan.latitude.toFixed(4)}, {scan.longitude.toFixed(4)}</span>
                  )}
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                  {scan.latitude !== null && scan.longitude !== null && (
                    <button
                      type="button"
                      onClick={() => onLocateScan(scan)}
                      className="button button-compact button-primary"
                      style={{ padding: "6px 12px", fontSize: 12 }}
                    >
                      <MapPin size={13} />
                      {language === "en" ? "View on map" : "Tingnan sa mapa"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => markCompleted(followUp.id)}
                    className="button button-compact"
                    style={{ padding: "6px 12px", fontSize: 12, borderColor: STATUS_COLORS.healthy, color: STATUS_COLORS.healthy }}
                  >
                    <CheckCircle2 size={13} />
                    {language === "en" ? "Mark done" : "Markahin tapos"}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setScheduleScanId(followUp.scanId); setScheduleDate(followUp.scheduledDate); removeFollowUp(followUp.id); }}
                    className="button button-compact"
                    style={{ padding: "6px 12px", fontSize: 12, borderColor: "var(--line)", color: "var(--text)" }}
                  >
                    <Edit size={13} />
                    {language === "en" ? "Change date" : "Baguhin petsa"}
                  </button>
                </div>
              </article>
            );
          })}
      </section>

      {/* Upcoming section */}
      <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {counts.upcoming > 0 && (
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", color: "var(--muted)", paddingLeft: 2 }}>
            {language === "en" ? "Scheduled later" : "Nakatakda"}
          </div>
        )}
        {computed
          .filter(f => f.displayStatus === "upcoming")
          .map(followUp => {
            const scan = scanFor(followUp.scanId);
            if (!scan) return null;
            const labels = conditionLabels(language);
            const info = statusInfo(followUp.displayStatus);
            return (
              <article
                key={followUp.id}
                className="panel"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "14px 18px",
                  borderLeft: `4px solid ${info.color}`,
                  background: "var(--bg)",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1, minWidth: 220 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <strong style={{ fontSize: 15 }}>{cropName(scan.crop)}</strong>
                    <span style={{ fontSize: 11, fontWeight: 600, color: info.color, textTransform: "uppercase", letterSpacing: "0.5px" }}>{info.label}</span>
                  </div>
                  <span style={{ fontSize: 12, color: "var(--muted)" }}>{labels[scan.status]} · {fmtDate(scan.capturedAt)}</span>
                  {scan.latitude !== null && scan.longitude !== null && (
                    <span style={{ fontSize: 11, color: "var(--muted)" }}>GPS: {scan.latitude.toFixed(4)}, {scan.longitude.toFixed(4)}</span>
                  )}
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                  {scan.latitude !== null && scan.longitude !== null && (
                    <button
                      type="button"
                      onClick={() => onLocateScan(scan)}
                      className="button button-compact button-primary"
                      style={{ padding: "6px 12px", fontSize: 12 }}
                    >
                      <MapPin size={13} />
                      {language === "en" ? "View on map" : "Tingnan sa mapa"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => markCompleted(followUp.id)}
                    className="button button-compact"
                    style={{ padding: "6px 12px", fontSize: 12, borderColor: STATUS_COLORS.healthy, color: STATUS_COLORS.healthy }}
                  >
                    <CheckCircle2 size={13} />
                    {language === "en" ? "Mark done" : "Markahin tapos"}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setScheduleScanId(followUp.scanId); setScheduleDate(followUp.scheduledDate); removeFollowUp(followUp.id); }}
                    className="button button-compact"
                    style={{ padding: "6px 12px", fontSize: 12, borderColor: "var(--line)", color: "var(--text)" }}
                  >
                    <Edit size={13} />
                    {language === "en" ? "Change date" : "Baguhin petsa"}
                  </button>
                </div>
              </article>
            );
          })}
        {counts.upcoming === 0 && counts.overdue === 0 && counts.due === 0 && (
          <section className="panel" style={{ padding: 24, textAlign: "center", color: "var(--muted)" }}>
            {language === "en" ? "No reminders scheduled yet." : "Walang papaalalang nakatakda pa."}
          </section>
        )}
      </section>

      {/* Completed section */}
      {counts.completed > 0 && (
        <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", color: "var(--muted)", paddingLeft: 2 }}>
            {language === "en" ? "Completed" : "Natapos"}
          </div>
          {computed
            .filter(f => f.displayStatus === "completed")
            .map(followUp => {
              const scan = scanFor(followUp.scanId);
              if (!scan) return null;
              const labels = conditionLabels(language);
              return (
                <article
                  key={followUp.id}
                  className="panel"
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    padding: "12px 18px",
                    borderLeft: `4px solid ${STATUS_COLORS.healthy}`,
                    background: "var(--surface)",
                    opacity: 0.85,
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1, minWidth: 220 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <strong style={{ fontSize: 14 }}>{cropName(scan.crop)}</strong>
                      <span style={{ fontSize: 10, color: STATUS_COLORS.healthy }}>{FOLLOW_UP_STATUS_LABELS[language].completed}</span>
                    </div>
                    <span style={{ fontSize: 11, color: "var(--muted)" }}>{labels[scan.status]} · {fmtDate(scan.capturedAt)}</span>
                  </div>
                  <span style={{ fontSize: 11, color: "var(--muted)" }}>{fmtDate(followUp.scheduledDate)}</span>
                </article>
              );
            })}
        </section>
      )}

      {/* Progress bar at bottom */}
      {totalTracked > 0 && (
        <section className="panel" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 12, color: "var(--muted)" }}>{language === "en" ? "Progress" : "Kaganapan"}</span>
            <span style={{ fontSize: 13, fontWeight: 600 }}>{progress}%</span>
          </div>
          <div style={{ height: 6, background: "var(--line)", borderRadius: 3, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${progress}%`, background: STATUS_COLORS.healthy, borderRadius: 3 }}></div>
          </div>
          <p style={{ fontSize: 11, color: "var(--muted)", margin: 0 }}>
            {counts.completed} of {totalTracked} {language === "en" ? "reminders done" : "papaalala na natapos"}
          </p>
        </section>
      )}
    </div>
  );
}
