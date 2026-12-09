"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LoaderCircle, Copy, Leaf, MapPin, ScanLine } from "lucide-react";

type Mode = "login" | "register" | "forgot" | "reset" | "offline" | "saved-code";

export default function LoginForm() {
  const [mode, setMode] = useState<Mode>("login");
  const [visible, setVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [token, setToken] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("mode");
    if (requested === "register") setMode("register");
    else if (requested === "forgot") setMode("forgot");
    else if (requested === "offline") setMode("offline");
    else if (requested === "reset" && params.get("token")) {
      setMode("reset");
      setToken(params.get("token") || "");
    }

    document.documentElement.dataset.theme =
      localStorage.getItem("look-updrone-theme") === "dark" ? "dark" : "light";
  }, []);

  function changeMode(next: Mode) {
    setError("");
    setSuccess("");
    setMode(next);

    const url =
      next === "login" ? "/login" :
      next === "register" ? "/login?mode=register" :
      next === "forgot" ? "/login?mode=forgot" :
      next === "offline" ? "/login?mode=offline" :
      "/login";

    window.history.replaceState({}, "", url);
  }

  async function post(url: string, body: object) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Something went wrong. Please try again.");
    return result;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      if (mode === "forgot") {
        const result = await post("/api/auth/recovery", {
          action: "email-request",
          email: form.get("email"),
        });
        setSuccess(result.message);
        return;
      }

      if (mode === "reset") {
        const password = String(form.get("password") || "");
        if (password !== String(form.get("confirmPassword") || "")) {
          throw new Error("The passwords do not match.");
        }
        await post("/api/auth/recovery", {
          action: "email-reset",
          token,
          password,
        });
        setSuccess("Password updated. You can now log in.");
        setMode("login");
        window.history.replaceState({}, "", "/login");
        return;
      }

      if (mode === "offline") {
        const password = String(form.get("password") || "");
        if (password !== String(form.get("confirmPassword") || "")) {
          throw new Error("The passwords do not match.");
        }
        await post("/api/auth/recovery", {
          action: "offline-reset",
          identifier: form.get("identifier"),
          recoveryCode: form.get("recoveryCode"),
          password,
        });
        setSuccess("Password updated using your offline recovery code. You can now log in.");
        setMode("login");
        window.history.replaceState({}, "", "/login");
        return;
      }

      if (mode === "register") {
        if (form.get("password") !== form.get("confirmPassword")) throw new Error("The passwords do not match.");
        const result = await post("/api/auth", {
          action: "register",
          fullName: form.get("fullName"),
          email: form.get("email"),
          password: form.get("password"),
          confirmPassword: form.get("confirmPassword"),
        });

        setRecoveryCode(result.recoveryCode);
        setMode("saved-code");
        return;
      }

      const login = String(form.get("login") || "").trim();
      await post("/api/auth", {
        action: "login",
        identifier: login,
        password: form.get("password"),
      });
      window.location.href = "/";
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function tryDemo() {
    setBusy(true);
    setError("");
    try {
      await post("/api/auth", { action: "demo" });
      window.location.href = "/";
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open the demo.");
      setBusy(false);
    }
  }

  const title =
    mode === "register" ? "Create account" :
    mode === "forgot" ? "Forgot password?" :
    mode === "reset" ? "Create a new password" :
    mode === "offline" ? "Offline password recovery" :
    mode === "saved-code" ? "Save your recovery code" : "Log in";

  const description =
    mode === "register" ? "Create your account and start monitoring your crops." :
    mode === "forgot" ? "Enter the email address linked to your account." :
    mode === "reset" ? "Choose a new password." :
    mode === "offline" ? "Use the recovery code saved when your account was created or from Account Settings." :
    mode === "saved-code" ? "This code is shown only once. Save it somewhere safe before continuing." :
    "Enter your email or farmer’s name to log in.";

  return (
    <main className="auth-page">
      <section className="auth-visual">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/pexels-tomfisk-5269068.jpg" alt="" />
        <div className="auth-wordmark">LookUp Drone</div>
        <div className="auth-visual-content">
          <span className="auth-eyebrow"><span/> A CLEARER VIEW OF YOUR FARM</span>
          <h1>Healthy crops start with a closer look.</h1>
          <p>Monitor your crops, find areas that need attention, and keep your farm records in one place.</p>
          <div className="auth-features">
            <span><ScanLine size={17}/> Crop monitoring</span>
            <span><MapPin size={17}/> GPS locations</span>
            <span><Leaf size={17}/> Farm insights</span>
          </div>
        </div>
        <div className="auth-visual-footer">Made for the people who grow our food.</div>
      </section>

      <section className="auth-side">
        <div className="auth-box">
          <div className="auth-kicker"><span className="auth-kicker-icon"><Leaf size={15}/></span> YOUR FARM, IN VIEW</div>
          <h2>{title}</h2>
          <p>{description}</p>

          {mode === "saved-code" ? (
            <div className="stack">
              <div className="token-box">
                <code style={{ overflowWrap: "anywhere" }}>{recoveryCode}</code>
                <button type="button" className="icon-button" aria-label="Copy recovery code"
                  onClick={async () => {
                    try { await navigator.clipboard.writeText(recoveryCode); setSuccess("Recovery code copied."); }
                    catch { setSuccess("Select and copy the recovery code manually."); }
                  }}>
                  <Copy size={18}/>
                </button>
              </div>
              <div className="notice">Keep this code private. It can reset your password without internet access. It becomes invalid after one successful use.</div>
              <button className="button button-primary" onClick={() => { window.location.href = "/setup"; }}>
                I saved my recovery code — continue
              </button>
            </div>
          ) : (
            <form onSubmit={submit} key={mode}>
              {(mode === "login" || mode === "register") && (
                <>
                  {mode === "register" && (
                    <>
                      <label className="field">Farmer’s name
                        <input name="fullName" autoComplete="name" required minLength={2} maxLength={80} placeholder="Enter your name"/>
                      </label>
                    </>
                  )}
                  {mode === "login" ? (
                    <label className="field">Email or farmer’s name
                      <input name="login" autoComplete="username" required maxLength={254} placeholder="Email or farmer’s name"/>
                    </label>
                  ) : (
                    <label className="field">Email address
                      <input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com"/>
                    </label>
                  )}

                  <div className="field">
                    <label htmlFor="password">Password</label>
                    <span className="input-wrap">
                      <input id="password" name="password" type={visible ? "text" : "password"} autoComplete={mode === "register" ? "new-password" : "current-password"} required minLength={mode === "register" ? 8 : 1} maxLength={128} placeholder={mode === "register" ? "8 or more characters" : "Your password"}/>
                      <button type="button" className="icon-button" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"}>{visible ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
                    </span>
                    {mode === "login" && <a className="auth-forgot" href="/login?mode=forgot">Forgot password?</a>}
                    {mode === "register" && <span className="hint">Use at least 8 characters.</span>}
                  </div>
                  {mode === "register" && <div className="field"><label htmlFor="confirm-password">Confirm password</label><span className="input-wrap"><input id="confirm-password" name="confirmPassword" type={confirmVisible ? "text" : "password"} autoComplete="new-password" required minLength={8} maxLength={128} placeholder="Enter your password again"/><button type="button" className="icon-button" onClick={() => setConfirmVisible(!confirmVisible)} aria-label={confirmVisible ? "Hide confirm password" : "Show confirm password"}>{confirmVisible ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span></div>}
                </>
              )}

              {mode === "forgot" && (
                <label className="field">Recovery email
                  <input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com"/>
                </label>
              )}

              {mode === "reset" && (
                <>
                  <label className="field">New password<input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password"/></label>
                  <label className="field">Confirm new password<input name="confirmPassword" type="password" required minLength={8} maxLength={128} autoComplete="new-password"/></label>
                </>
              )}

              {mode === "offline" && (
                <>
                  <label className="field">Email or existing username<input name="identifier" required maxLength={254} autoComplete="username"/></label>
                  <label className="field">One-time recovery code<input name="recoveryCode" required autoComplete="off" spellCheck={false}/></label>
                  <label className="field">New password<input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password"/></label>
                  <label className="field">Confirm new password<input name="confirmPassword" type="password" required minLength={8} maxLength={128} autoComplete="new-password"/></label>
                </>
              )}

              {error && <div className="auth-error" role="alert">{error}</div>}
              {success && <div className="notice" role="status">{success}</div>}

              <button className={`button button-primary${mode === "register" ? " auth-create-button" : ""}`} disabled={busy}>
                {busy ? <LoaderCircle size={18} className="spin"/> :
                  mode === "register" ? "Create account" :
                  mode === "forgot" ? "Send reset link" :
                  mode === "reset" || mode === "offline" ? "Update password" : "Log in"} {!busy && <ArrowRight size={17}/>}
              </button>
            </form>
          )}

          {mode === "login" && (
            <>
              <p className="auth-switch">New here? <button className="auth-create-link" type="button" onClick={() => changeMode("register")}>Create account</button></p>
              <div className="divider">or</div>
              <button className="button" disabled={busy} onClick={() => void tryDemo()}>Try the demo farm</button>
            </>
          )}

          {mode === "register" && <p className="auth-switch">Already have an account? <button type="button" onClick={() => changeMode("login")}>Log in</button></p>}
          {mode === "forgot" && <p className="auth-switch">No internet? <button type="button" onClick={() => changeMode("offline")}>Use offline recovery code</button></p>}
          {mode === "offline" && <p className="auth-switch">Have internet access? <button type="button" onClick={() => changeMode("forgot")}>Use email recovery</button></p>}
          {(mode === "forgot" || mode === "reset" || mode === "offline") && <p className="auth-switch"><button type="button" onClick={() => changeMode("login")}>Back to log in</button></p>}
        </div>
      </section>
    </main>
  );
}
