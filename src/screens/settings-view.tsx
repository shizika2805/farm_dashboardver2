"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Bell, Copy, KeyRound, Lock, LogOut, LoaderCircle, Moon, RefreshCw, Save, Sun, User, HelpCircle } from "lucide-react";
import type { FarmData } from "@/lib/types";
import { STATUS_COLORS } from "@/lib/types";
import type { DashboardLanguage } from "@/components/dashboard/dashboard-copy";
import { HelpView } from "./help-view";

interface Props {
  data: FarmData;
  language: DashboardLanguage;
  refresh: () => void;
  toast: (message: string, error?: boolean) => void;
  dark: boolean;
  setDark: (dark: boolean) => void;
  onLogout: () => void;
}

const SETTINGS: { id: "account" | "security" | "help"; label: string; icon: React.ElementType }[] = [
  { id: "account", label: "Account / Profile", icon: User },
  { id: "security", label: "Password & Security", icon: Lock },
  { id: "help", label: "Help Centre", icon: HelpCircle },
];

export function SettingsView({ data, language, refresh, toast, dark, setDark, onLogout }: Props) {
  const [tab, setTab] = useState<"account" | "security" | "help">("account");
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
    <div className="settings-page" style={{ display: "flex", flexDirection: "column", gap: 0 }}>
      <nav className="settings-nav" style={{
        borderRight: "1px solid var(--line)",
        minWidth: 260,
        display: "flex",
        flexDirection: "column",
      }}>
        <div style={{ padding: 20, borderBottom: "1px solid var(--line)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ width: 32, height: 32, borderRadius: 8, background: "var(--surface)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 14, color: "var(--text)" }}>
              {data.user.fullName.split(" ").map(p => p[0]).join("").toUpperCase().slice(0, 2)}
            </span>
            <div>
              <div style={{ fontWeight: 600, fontSize: 15, color: "var(--text)" }}>{data.user.fullName}</div>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>{data.user.farmName}</div>
            </div>
          </div>
        </div>
        {SETTINGS.map(s => (
          <button
            key={s.id}
            type="button"
            className={`settings-nav-item ${tab === s.id ? "active" : ""}`}
            onClick={() => setTab(s.id)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "12px 20px",
              width: "100%",
              border: "none",
              background: tab === s.id ? "var(--soft)" : "transparent",
              color: tab === s.id ? "var(--green)" : "var(--text)",
              fontSize: 14,
              cursor: "pointer",
              textAlign: "left",
              borderRadius: 0,
            }}
          >
            <s.icon size={16} style={{ color: tab === s.id ? "var(--green)" : "inherit" }} />
            <span>{s.label}</span>
          </button>
        ))}
        <div style={{ padding: 20, borderTop: "1px solid var(--line)", marginTop: "auto" }}>
          <div className="appearance" style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>{language === "en" ? "Appearance" : "Porma"}</div>
            <button className={!dark ? "active" : ""} onClick={() => setDark(false)} aria-pressed={!dark} style={{ padding: "4px 10px", fontSize: 12, border: "1px solid var(--line)", borderRadius: 6, background: !dark ? "var(--surface)" : "transparent", cursor: "pointer" }}>
              <Sun size={14}/> Light
            </button>
            <button className={dark ? "active" : ""} onClick={() => setDark(true)} aria-pressed={dark} style={{ padding: "4px 10px", fontSize: 12, border: "1px solid var(--line)", borderRadius: 6, background: dark ? "var(--surface)" : "transparent", cursor: "pointer" }}>
              <Moon size={14}/> Dark
            </button>
          </div>
          <button onClick={onLogout} style={{
            width: "100%",
            padding: "10px 16px",
            border: "1px solid var(--danger-soft)",
            borderRadius: 8,
            background: "transparent",
            color: STATUS_COLORS.disease,
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
          }}>
            <LogOut size={16}/> {language === "en" ? "Log out" : "Mag-log out"}
          </button>
        </div>
      </nav>

      <main className="settings-main" style={{ flex: 1, padding: 24, overflowY: "auto", minHeight: 0 }}>
        {tab === "account" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {demo && <div className="notice"><span>You are using a demo farm. Create an account to keep your own data and set a password.</span><a href="/login?mode=register">Create account</a></div>}
            <section className="panel" style={{ border: "1px solid var(--line)", borderRadius: 12, overflow: "hidden" }}>
              <div className="panel-heading" style={{ padding: 16, borderBottom: "1px solid var(--line)", display: "flex", alignItems: "center", gap: 10 }}>
                <div className="heading-with-icon"><User size={18}/><h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: "var(--text)" }}>Your profile</h2></div>
              </div>
              <form className="form" onSubmit={saveProfile} style={{ padding: 16 }}>
                <div className="form-row" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                  <label className="field" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>{language === "en" ? "Full name" : "Pangalan"}</span>
                    <input name="fullName" required minLength={2} maxLength={80} defaultValue={data.user.fullName} style={{ padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, background: "var(--bg)" }}/>
                  </label>
                  <label className="field" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>{language === "en" ? "Farm name shown in the app" : "Pangalan ng sakahan"}</span>
                    <input name="farmName" required minLength={3} maxLength={40} defaultValue={data.user.farmName} style={{ padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, background: "var(--bg)" }}/>
                  </label>
                  <label className="field" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>{language === "en" ? "Recovery email" : "Email para sa pag-iwas"}</span>
                    <input name="email" type="email" autoComplete="email" maxLength={254} defaultValue={data.user.email ?? ""} placeholder="you@example.com" style={{ padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, background: "var(--bg)" }}/>
                    <span className="hint" style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>{language === "en" ? "Used for password recovery when internet access is available." : "Gamit sa pag-recover ng password kapag walang internet."}</span>
                  </label>
                </div>
                <div className="form-actions" style={{ marginTop: 16 }}>
                  <button className="button button-primary" disabled={saving} style={{ padding: "10px 20px" }}>{saving ? <LoaderCircle size={17} className="spin"/> : <Save size={17}/>} {language === "en" ? "Save profile" : "I-save ang profile"}</button>
                </div>
              </form>
            </section>

            <div className="form-actions" style={{ marginTop: 16 }}>
              <button className="button button-danger" onClick={onLogout} style={{ width: "auto", padding: "10px 20px" }}>
                <LogOut size={16}/> {language === "en" ? "Log out" : "Mag-log out"}
              </button>
            </div>
          </div>
        )}

        {tab === "security" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <section className="panel" style={{ border: "1px solid var(--line)", borderRadius: 12, overflow: "hidden" }}>
              <div className="panel-heading" style={{ padding: 16, borderBottom: "1px solid var(--line)", display: "flex", alignItems: "center", gap: 10 }}>
                <div className="heading-with-icon"><Lock size={18}/><h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: "var(--text)" }}>Password</h2></div>
                {demo && <div style={{ marginLeft: "auto", fontSize: 12, color: "var(--muted)" }}>Available after you create an account.</div>}
              </div>
              <form className="form" onSubmit={savePassword} style={{ padding: 16 }}>
                <div className="form-row" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <label className="field" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>{language === "en" ? "Current password" : "Nakatakdang password"}</span>
                    <input name="currentPassword" type="password" autoComplete="current-password" required disabled={demo} style={{ padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, background: "var(--bg)" }}/>
                  </label>
                  <label className="field" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>{language === "en" ? "New password (8 or more characters)" : "Bagong password (8 o higit pang character)"}</span>
                    <input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required disabled={demo} style={{ padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, background: "var(--bg)" }}/>
                  </label>
                </div>
                <div className="form-actions" style={{ marginTop: 16 }}>
                  <button className="button" disabled={saving || demo} style={{ padding: "10px 20px" }}>{language === "en" ? "Change password" : "Baguhin ang password"}</button>
                </div>
              </form>
            </section>

            {!demo && (
              <section className="panel" style={{ border: "1px solid var(--line)", borderRadius: 12, overflow: "hidden" }}>
                <div className="panel-heading" style={{ padding: 16, borderBottom: "1px solid var(--line)", display: "flex", alignItems: "center", gap: 10 }}>
                  <div className="heading-with-icon"><KeyRound size={18}/><h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: "var(--text)" }}>Offline recovery code</h2></div>
                </div>
                <div style={{ padding: 16 }}>
                  <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>{language === "en" ? "Use this code to reset your password even when the farm has no internet connection." : "Gamitin ang code na ito para i-reset ang password kahit walang internet sa sakahan."}</p>
                  <div className="panel-body stack" style={{ gap: 12, marginTop: 12 }}>
                    {recoveryCode && (
                      <div className="token-box" style={{ display: "flex", alignItems: "center", gap: 10, padding: 12, background: "var(--surface)", borderRadius: 8, border: "1px solid var(--line)" }}>
                        <code style={{ fontSize: 14, fontFamily: "monospace", letterSpacing: 1, color: "var(--text)", flex: 1 }}>{recoveryCode}</code>
                        <button className="icon-button" type="button" aria-label="Copy recovery code" style={{ padding: 8, border: "1px solid var(--line)", borderRadius: 6, background: "var(--bg)", cursor: "pointer" }}
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(recoveryCode);
                              toast("Recovery code copied.");
                            } catch {
                              toast("Select the code and copy it manually.", true);
                            }
                          }}>
                          <Copy size={16}/>
                        </button>
                      </div>
                    )}
                    <p className="hint" style={{ fontSize: 11, color: "var(--muted)" }}>{language === "en" ? "The code is shown only once. Keep it somewhere safe. Generating a new code invalidates the previous one." : "Ipapakita ang code nang isang beses lang. Mag-ingat at sunduin ito. Pagpapatungkaling bagong code ay nagpapabawi sa nakaraang code."}</p>
                    <div className="form-actions">
                      <button className="button button-primary" type="button" disabled={saving} onClick={() => void generateRecoveryCode()} style={{ padding: "10px 20px" }}>
                        <KeyRound size={16}/> {language === "en" ? "Generate recovery code" : "Palit ang code ng pag-iwas"}
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            <section className="panel" style={{ border: "1px solid var(--line)", borderRadius: 12, overflow: "hidden" }}>
              <div className="panel-heading" style={{ padding: 16, borderBottom: "1px solid var(--line)", display: "flex", alignItems: "center", gap: 10 }}>
                <div className="heading-with-icon"><Bell size={18}/><h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: "var(--text)" }}>Detection confidence</h2></div>
              </div>
              <form className="form" onSubmit={saveDetectionConfidence} style={{ padding: 16 }}>
                <label className="field" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>{language === "en" ? "Minimum confidence" : "Minimum na kakayahang nakinabang"}</span>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <strong style={{ fontSize: 13, color: "var(--text)" }}>{confidenceValue}%</strong>
                    <span style={{ fontSize: 11, color: "var(--muted)" }}>{language === "en" ? "model certainty" : "tiyak ng modelo"}</span>
                  </div>
                  <input id="detection-confidence" type="range" min="10" max="99" step="1" value={confidenceValue} onChange={event => setConfidence(Number(event.target.value))} style={{ width: "100%", marginTop: 4 }} aria-valuetext={`${confidenceValue}% minimum confidence`}/>
                  <span className="hint" style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>{language === "en" ? "Higher values hide more uncertain results but may miss real problems. Lower values show more results and may include more mistakes. Confirm important findings in the field." : "Mas mataas na halaga ay nakukubli ang higit na hindi tiyak na resulta ngunit maaaring mawalan ng tunay na problema. Mas mababang halaga ay nagpapakita ng higit na resulta ngunit maaaring magdagdag ng mga pagkakamaling. Konformahin ang mahahalagang resulta sa field."}</span>
                </label>
                <div className="form-actions" style={{ marginTop: 16 }}>
                  <button className="button button-primary" disabled={saving || demo} style={{ padding: "10px 20px" }}><Save size={17}/> {language === "en" ? "Save confidence" : "I-save ang katiyakan"}</button>
                </div>
              </form>
            </section>
          </div>
        )}

        {tab === "help" && <HelpView/>}
      </main>
    </div>
  );
}
