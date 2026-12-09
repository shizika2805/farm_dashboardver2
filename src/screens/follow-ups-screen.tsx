"use client";

import { useCallback, useMemo, useState } from "react";
import { AlertTriangle, Bell, Calendar, CheckCircle2, Clock, Edit, MapPin, Play, RefreshCw } from "lucide-react";
import { STATUS_COLORS, cropName, type FarmData, type HealthStatus, type Scan } from "@/lib/types";
import type { DashboardLanguage } from "@/components/dashboard/dashboard-copy";

type FollowUpStatus = "upcoming" | "due" | "overdue" | "completed";

interface FollowUp {
  id: string;
  scanId: string;
  scheduledDate: string; // YYYY-MM-DD
  status: FollowUpStatus;
  createdAt: string;
}

const FOLLOW_UP_STATUS_LABELS: Record<DashboardLanguage, Record<FollowUpStatus, string>> = {
  en: {
    upcoming: "Upcoming",
    due: "Due",
    overdue: "Overdue",
    completed: "Completed",
  },
  fil: {
    upcoming: "Darating",
    due: "Nakatakda ngayon",
    overdue: "Nakalipas na",
    completed: "Natapos",
  },
};

const FOLLOW_UP_STATUS_DESC: Record<DashboardLanguage, Record<FollowUpStatus, string>> = {
  en: {
    upcoming: "Scheduled for re-check",
    due: "Check today",
    overdue: "Past due date",
    completed: "Follow-up done",
  },
  fil: {
    upcoming: "Nakatakda para sa pagsuri muli",
    due: "Suriin ngayong araw",
    overdue: "Nakalipas na ang petsa",
    completed: "Natapos na ang follow-up",
  },
};

const ACTION_LABELS: Record<DashboardLanguage, Record<string, string>> = {
  en: {
    schedule: "Schedule Follow-up",
    reschedule: "Reschedule",
    start: "Start Follow-up Monitoring",
    complete: "Mark Completed",
    viewOnTracker: "View on Field Tracker",
    linkObservation: "View Previous Observation",
  },
  fil: {
    schedule: "I-schedule ang Follow-up",
    reschedule: "I-schedule Muli",
    start: "Simulan ang Follow-up Monitoring",
    complete: "Markahin bilang Natapos",
    viewOnTracker: "Tingnan sa Field Tracker",
    linkObservation: "Tingnan ang Unang Pagsuri",
  },
};

function conditionLabels(language: DashboardLanguage): Record<HealthStatus, string> {
  return language === "fil"
    ? { healthy: "Malusog", wilting: "Nalalanta", disease: "Posibleng Sakit", pest: "Posibleng Peste", unknown: "Hindi Tiyak" }
    : { healthy: "Healthy", wilting: "Wilting", disease: "Possible Disease", pest: "Possible Pest", unknown: "Unknown" };
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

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

  const attentionScans = useMemo(() => {
    return data.scans.filter(s => s.status === "wilting" || s.status === "disease" || s.status === "pest");
  }, [data.scans]);

  const scansWithoutFollowUp = useMemo(() => {
    const scheduledIds = new Set(followUps.map(f => f.scanId));
    return attentionScans.filter(s => !scheduledIds.has(s.id));
  }, [attentionScans, followUps]);

  const computedFollowUps = useMemo(() => {
    return followUps.map(f => {
      const scan = data.scans.find(s => s.id === f.scanId);
      return { ...f, scan, displayStatus: computeStatus(f.scheduledDate, f.status) };
    });
  }, [followUps, data.scans]);

  const summary = useMemo(() => {
    const counts: Record<FollowUpStatus, number> = { upcoming: 0, due: 0, overdue: 0, completed: 0 };
    computedFollowUps.forEach(f => { counts[f.displayStatus]++; });
    return counts;
  }, [computedFollowUps]);

  const totalTracked = summary.upcoming + summary.due + summary.overdue + summary.completed;
  const progress = totalTracked > 0 ? Math.round((summary.completed / totalTracked) * 100) : 0;

  const scheduleFollowUp = useCallback((scan: Scan) => {
    setScheduleScanId(scan.id);
    setScheduleDate("");
  }, []);

  const saveSchedule = useCallback(() => {
    if (!scheduleScanId || !scheduleDate) return;
    const newFollowUp: FollowUp = {
      id: `fu-${Date.now()}`,
      scanId: scheduleScanId,
      scheduledDate: scheduleDate,
      status: "upcoming",
      createdAt: new Date().toISOString(),
    };
    setFollowUps(prev => [...prev, newFollowUp]);
    setScheduleScanId(null);
    setScheduleDate("");
  }, [scheduleScanId, scheduleDate]);

  const rescheduleFollowUp = useCallback((followUpId: string, newDate: string) => {
    setFollowUps(prev => prev.map(f => f.id === followUpId ? { ...f, scheduledDate: newDate, status: "upcoming" } : f));
  }, []);

  const markCompleted = useCallback((followUpId: string) => {
    setFollowUps(prev => prev.map(f => f.id === followUpId ? { ...f, status: "completed" } : f));
  }, []);

  const deleteFollowUp = useCallback((followUpId: string) => {
    setFollowUps(prev => prev.filter(f => f.id !== followUpId));
  }, []);

  const scanForFollowUp = (followUp: FollowUp) => data.scans.find(s => s.id === followUp.scanId);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Summary cards */}
      <section className="panel" style={{ padding: 18, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
        {[
          { key: "upcoming" as const, label: FOLLOW_UP_STATUS_LABELS[language].upcoming, count: summary.upcoming, color: STATUS_COLORS.wilting, icon: <Clock size={18} /> },
          { key: "due" as const, label: FOLLOW_UP_STATUS_LABELS[language].due, count: summary.due, color: STATUS_COLORS.disease, icon: <AlertTriangle size={18} /> },
          { key: "overdue" as const, label: FOLLOW_UP_STATUS_LABELS[language].overdue, count: summary.overdue, color: "#b91c1c", icon: <Bell size={18} /> },
          { key: "completed" as const, label: FOLLOW_UP_STATUS_LABELS[language].completed, count: summary.completed, color: STATUS_COLORS.healthy, icon: <CheckCircle2 size={18} /> },
        ].map(card => (
          <div key={card.key} style={{ display: "flex", flexDirection: "column", gap: 6, padding: 14, borderRadius: 10, background: "var(--surface)", border: `1px solid ${card.color}33` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>{card.icon}<span style={{ fontSize: 11, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.5px" }}>{card.label}</span></div>
            <div style={{ fontSize: 26, fontWeight: 700, color: card.color }}>{card.count}</div>
          </div>
        ))}
      </section>

      {/* Goal gradient progress */}
      {totalTracked > 0 && (
        <section className="panel" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 13, color: "var(--muted)" }}>{language === "en" ? "Follow-up completion" : "Katapusan ng follow-up"}</span>
            <span style={{ fontSize: 13, fontWeight: 600 }}>{progress}% ({summary.completed} of {totalTracked})</span>
          </div>
          <div style={{ height: 8, background: "var(--line)", borderRadius: 4, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${progress}%`, background: STATUS_COLORS.healthy, borderRadius: 4 }}></div>
          </div>
          <p style={{ fontSize: 12, color: "var(--muted)", margin: 0 }}>
            {language === "en"
              ? `Keep revisiting areas until all follow-ups are completed.`
              : `Pagmasdan muli ang mga lugar hanggang lahat ng follow-up ay natapos.`}
          </p>
        </section>
      )}

      {/* Schedule new follow-up section */}
      {scansWithoutFollowUp.length > 0 && (
        <section className="panel" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Play size={16} />
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: "var(--text)" }}>{language === "en" ? "Schedule a new follow-up" : "I-schedule ang bagong follow-up"}</h3>
          </div>
          <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>
            {language === "en"
              ? "Choose an area that needs re-checking and pick a date to revisit."
              : "Pumili ng lugar na kailangang suriin muli at piliin ang petsa ng pagbabalik."}
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10 }}>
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
                    gap: 8,
                    padding: 12,
                    border: `1px solid var(--line)`,
                    borderRadius: 8,
                    background: "var(--bg)",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ width: 10, height: 10, borderRadius: "50%", background: STATUS_COLORS[scan.status], display: "inline-block" }} />
                    <span style={{ fontSize: 13, fontWeight: 600 }}>{cropName(scan.crop)}</span>
                  </div>
                  <span style={{ fontSize: 12, color: "var(--muted)" }}>{labels[scan.status]}</span>
                  <span style={{ fontSize: 11, color: "var(--muted)" }}>{new Date(scan.capturedAt).toLocaleDateString(language === "fil" ? "fil-PH" : "en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Schedule date picker modal (inline) */}
      {scheduleScanId && (
        <section className="panel" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12, background: "var(--soft)", border: "1px solid var(--line)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Calendar size={18} />
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: "var(--text)" }}>{language === "en" ? "Choose follow-up date" : "Piliin ang petsa ng follow-up"}</h3>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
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

      {/* Follow-up list */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {computedFollowUps.length === 0 ? (
          <section className="panel" style={{ padding: 28, textAlign: "center", color: "var(--muted)" }}>
            {language === "en" ? "No follow-ups scheduled yet. Select an area above to schedule one." : "Walang naitakdang follow-up ngayon. Pumili ng lugar itaas para i-schedule."}
          </section>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {computedFollowUps.map(followUp => {
              const scan = scanForFollowUp(followUp);
              if (!scan) return null;
              const labels = conditionLabels(language);
              const statusLabel = FOLLOW_UP_STATUS_LABELS[language][followUp.displayStatus];
              const statusColor = followUp.displayStatus === "completed" ? STATUS_COLORS.healthy : followUp.displayStatus === "overdue" ? "#b91c1c" : followUp.displayStatus === "due" ? STATUS_COLORS.disease : STATUS_COLORS.wilting;
              const locale = language === "fil" ? "fil-PH" : "en-US";

              return (
                <article
                  key={followUp.id}
                  className="panel"
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    padding: "16px 20px",
                    borderLeft: `4px solid ${statusColor}`,
                    background: followUp.displayStatus === "overdue" ? "var(--danger-soft)" : "var(--bg)",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1, minWidth: 260 }}>
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
                      <strong style={{ fontSize: 15 }}>{cropName(scan.crop)}</strong>
                      <span style={{ fontSize: 12, fontWeight: 600, color: statusColor }}>{labels[scan.status]}</span>
                      <span style={{ fontSize: 11, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.5px" }}>{statusLabel}</span>
                    </div>
                    <p style={{ fontSize: 13, margin: 0, color: "var(--text)" }}>
                      {language === "en"
                        ? `Last observed: ${new Date(scan.capturedAt).toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" })}`
                        : `Huling naitala: ${new Date(scan.capturedAt).toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" })}`}
                    </p>
                    <p style={{ fontSize: 13, margin: 0, color: "var(--text)" }}>
                      {language === "en"
                        ? `Scheduled: ${new Date(followUp.scheduledDate).toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" })}`
                        : `Nakatakda: ${new Date(followUp.scheduledDate).toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" })}`}
                    </p>
                    {scan.latitude !== null && scan.longitude !== null && (
                      <p style={{ fontSize: 12, color: "var(--muted)" }}>
                        GPS: {scan.latitude.toFixed(5)}, {scan.longitude.toFixed(5)}
                      </p>
                    )}
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                    {scan.latitude !== null && scan.longitude !== null && (
                      <button
                        type="button"
                        onClick={() => onLocateScan(scan)}
                        className="button button-compact button-primary"
                        style={{ padding: "6px 12px", fontSize: 12 }}
                      >
                        <MapPin size={13} />
                        {language === "en" ? "View on Field Tracker" : "Tingnan sa Field Tracker"}
                      </button>
                    )}
                    {followUp.displayStatus !== "completed" && (
                      <>
                        <button
                          type="button"
                          onClick={() => markCompleted(followUp.id)}
                          className="button button-compact"
                          style={{ padding: "6px 12px", fontSize: 12, borderColor: STATUS_COLORS.healthy, color: STATUS_COLORS.healthy }}
                        >
                          <CheckCircle2 size={13} />
                          {language === "en" ? "Mark Completed" : "Markahin bilang Natapos"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setScheduleScanId(followUp.scanId);
                            setScheduleDate(followUp.scheduledDate);
                            // We need to handle reschedule differently - let's use a separate state
                            // For now, delete and re-schedule
                            deleteFollowUp(followUp.id);
                          }}
                          className="button button-compact"
                          style={{ padding: "6px 12px", fontSize: 12, borderColor: "var(--line)", color: "var(--text)" }}
                        >
                          <Edit size={13} />
                          {language === "en" ? "Reschedule" : "I-schedule Muli"}
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
