"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Activity, Copy, KeyRound, LoaderCircle, LogOut, Moon, RefreshCw, Save, Sun } from "lucide-react";
import type { FarmData } from "@/lib/types";
import type { DashboardLanguage } from "@/components/dashboard/dashboard-copy";
import { HelpView } from "./help-view";

type ComponentHealth = { database: string; model: string; camera: string; drone: { status: string; lastSeen: string | null; ageSeconds: number | null } };
const COMPONENT_LABELS: Record<string, string> = { database: "Farm database", model: "ML model service", camera: "Raspberry Pi camera stream", drone: "Drone data link" };
const HEALTH_COPY: Record<string, string> = {
  connected: "Connected",
  unavailable: "Not responding",
  not_configured: "Not configured",
  configured: "Configured; no health probe",
  stale: "No recent updates",
  no_data: "Waiting for first update",
};

function ComponentStatusPanel() {
  const [health, setHealth] = useState<ComponentHealth | null>(null);
  const [checkedAt, setCheckedAt] = useState("");
  const [checking, setChecking] = useState(false);
  const check = useCallback(async () => {
    try {
      const response = await fetch("/api/health", { cache: "no-store" });
      const result = await response.json();
      setHealth(result.components || null);
      setCheckedAt(result.checkedAt || new Date().toISOString());
    } catch {
      setHealth({ database: "unavailable", model: "unknown", camera: "unknown", drone: { status: "unknown", lastSeen: null, ageSeconds: null } });
      setCheckedAt(new Date().toISOString());
    }
  }, []);
  useEffect(() => {
    const initialCheck = window.setTimeout(() => void check(), 0);
    const interval = setInterval(() => void check(), 30000);
    return () => { clearTimeout(initialCheck); clearInterval(interval); };
  }, [check]);

  const statuses: Record<string, string> = health ? { database: health.database, model: health.model, camera: health.camera, drone: health.drone.status } : {};
  return <section className="panel component-status-panel">
    <div className="panel-heading"><div><div className="heading-with-icon"><Activity size={19}/><h2>System status</h2></div><p>Connection checks refresh every 30 seconds.</p></div><button className="button button-compact" onClick={() => { setChecking(true); void check().finally(() => setChecking(false)); }} disabled={checking}><RefreshCw size={14} className={checking ? "spin" : ""}/>Check now</button></div>
    <div className="component-status-list">{Object.entries(COMPONENT_LABELS).map(([key, label]) => {
      const state = statuses[key] || "checking";
      const healthy = state === "connected";
      const droneAge = key === "drone" ? health?.drone.ageSeconds : null;
      const detail = key === "drone" && droneAge !== null && droneAge !== undefined ? `Last update ${droneAge}s ago` : key === "camera" && state === "not_configured" ? "A device camera can still be selected in Live view." : key === "camera" && state === "configured" ? "Check the live view to confirm the stream." : "";
      return <div className="component-status-row" key={key}><span className={`status-dot ${healthy ? "status-good" : state === "checking" ? "status-waiting" : "status-bad"}`}/><span className="component-status-label">{label}</span><span className="component-status-value">{HEALTH_COPY[state] || state}</span>{detail && <small>{detail}</small>}</div>;
    })}</div>
    {checkedAt && <p className="component-checked">Checked {new Date(checkedAt).toLocaleTimeString()}</p>}
  </section>;
}

interface Props {
  data: FarmData;
  language: DashboardLanguage;
  refresh: () => void;
  toast: (message: string, error?: boolean) => void;
  dark: boolean;
  setDark: (dark: boolean) => void;
  onLogout: () => void;
}

export function SettingsView({ data, language, refresh, toast, dark, setDark, onLogout }: Props) {
  const [tab, setTab] = useState<"account" | "help">("account");
  const [saving, setSaving] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState("");
  const [confidence, setConfidence] = useState<number | null>(null);
  const confidenceValue = confidence ?? data.settings.confidence;
  const demo = data.user.isDemo;

  async function save(body: object) {
    setSaving(true);
    try {
      const response = await fetch("/api/farm", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      toast("Saved.");
      refresh();
      return result;
    } catch (error) { toast(error instanceof Error && error.message ? error.message : "Could not save. Please try again.", true); return null; }
    finally { setSaving(false); }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await save({ action: "profile", fullName: form.get("fullName"), farmName: form.get("farmName"), email: form.get("email") });
  }
  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    if (await save({ action: "password", currentPassword: form.get("currentPassword"), password: form.get("password") })) element.reset();
  }
  async function saveDetectionConfidence(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (await save({ confidence: confidenceValue })) setConfidence(null);
  }
  async function generateRecoveryCode() {
    if (!window.confirm("Generate a new recovery code? Your previous code will stop working.")) return;
    const result = await save({ action: "recovery-code" });
    if (result?.recoveryCode) {
      setRecoveryCode(result.recoveryCode);
      toast("New offline recovery code generated. Save it now.");
    }
  }

  return (
    <div className="stack">
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "account"} className={tab === "account" ? "active" : ""} onClick={() => setTab("account")}>Account</button>
        <button role="tab" aria-selected={tab === "help"} className={tab === "help" ? "active" : ""} onClick={() => setTab("help")}>Help centre</button>
      </div>

      {tab === "account" && (
        <>
          {demo && <div className="notice"><span>You are using a demo farm. Create an account to keep your own data and set a password.</span><a href="/login?mode=register">Create account</a></div>}
          <ComponentStatusPanel/>
          <section className="panel">
            <div className="panel-heading"><div><h2>Your profile</h2>{!demo && <p>Your login email: <strong>{data.user.email || "Not set"}</strong></p>}</div></div>
            <form className="form" onSubmit={saveProfile}>
              <div className="form-row">
                <label className="field">Full name<input name="fullName" required minLength={2} maxLength={80} defaultValue={data.user.fullName}/></label>
                <label className="field">Farm name shown in the app<input name="farmName" required minLength={3} maxLength={40} defaultValue={data.user.farmName}/></label>
                <label className="field">Recovery email
                  <input name="email" type="email" autoComplete="email" maxLength={254} defaultValue={data.user.email ?? ""} placeholder="you@example.com"/>
                  <span className="hint">Used for password recovery when internet access is available.</span>
                </label>
              </div>
              <div className="form-actions"><button className="button button-primary" disabled={saving}>{saving ? <LoaderCircle size={17} className="spin"/> : <Save size={17}/>}Save profile</button></div>
            </form>
          </section>
          <section className="panel">
            <div className="panel-heading"><div><h2>Password</h2>{demo && <p>Available after you create an account.</p>}</div></div>
            <form className="form" onSubmit={savePassword}>
              <div className="form-row">
                <label className="field">Current password<input name="currentPassword" type="password" autoComplete="current-password" required disabled={demo}/></label>
                <label className="field">New password (8 or more characters)<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required disabled={demo}/></label>
              </div>
              <div className="form-actions"><button className="button" disabled={saving || demo}>Change password</button></div>
            </form>
          </section>
          <section className="panel">
            <div className="panel-heading"><div><h2>Detection confidence</h2><p>Choose how certain the model must be before showing a crop finding.</p></div></div>
            <form className="form" onSubmit={saveDetectionConfidence}>
              <label className="field" htmlFor="detection-confidence">Minimum confidence <strong>{confidenceValue}%</strong>
                <input id="detection-confidence" type="range" min="10" max="99" step="1" value={confidenceValue} onChange={event => setConfidence(Number(event.target.value))} aria-valuetext={`${confidenceValue}% minimum confidence`}/>
                <span className="hint">Higher values hide more uncertain results but may miss real problems. Lower values show more results and may include more mistakes. Confirm important findings in the field.</span>
              </label>
              <div className="form-actions"><button className="button button-primary" disabled={saving || demo}><Save size={17}/>Save confidence</button></div>
            </form>
          </section>
          {!demo && (
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Offline recovery code</h2>
                  <p>Use this code to reset your password even when the farm has no internet connection.</p>
                </div>
              </div>
              <div className="panel-body stack" style={{ gap: 12 }}>
                {recoveryCode && (
                  <div className="token-box">
                    <code>{recoveryCode}</code>
                    <button className="icon-button" type="button" aria-label="Copy recovery code"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(recoveryCode);
                          toast("Recovery code copied.");
                        } catch {
                          toast("Select the code and copy it manually.", true);
                        }
                      }}>
                      <Copy size={18}/>
                    </button>
                  </div>
                )}
                <p className="hint">The code is shown only once. Keep it somewhere safe. Generating a new code invalidates the previous one.</p>
                <div className="form-actions">
                  <button className="button button-primary" type="button" disabled={saving} onClick={() => void generateRecoveryCode()}>
                    <KeyRound size={17}/>Generate recovery code
                  </button>
                </div>
              </div>
            </section>
          )}
          <section className="panel">
            <div className="panel-body" style={{ paddingTop: 20 }}>
              <div className="row-between">
                <div><strong>Appearance</strong><p className="hint">Choose the look that is easiest on your eyes.</p></div>
                <div className="appearance">
                  <button className={!dark ? "active" : ""} onClick={() => setDark(false)} aria-pressed={!dark}><Sun size={16}/>Light</button>
                  <button className={dark ? "active" : ""} onClick={() => setDark(true)} aria-pressed={dark}><Moon size={16}/>Dark</button>
                </div>
              </div>
            </div>
          </section>
          <div className="form-actions"><button className="button button-danger" onClick={onLogout}><LogOut size={17}/>Log out</button></div>
        </>
      )}

      {tab === "help" && <HelpView/>}
    </div>
  );
}
