"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff, LoaderCircle, Copy } from "lucide-react";
import { Brand } from "@/components/ui";

type Mode = "login" | "register" | "forgot" | "reset" | "offline" | "saved-code";

export default function LoginForm() {
  const [mode, setMode] = useState<Mode>("login");
  const [visible, setVisible] = useState(false);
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
          username: form.get("username"),
          recoveryCode: form.get("recoveryCode"),
          password,
        });
        setSuccess("Password updated using your offline recovery code. You can now log in.");
        setMode("login");
        window.history.replaceState({}, "", "/login");
        return;
      }

      if (mode === "register") {
        const result = await post("/api/auth", {
          action: "register",
          username: form.get("username"),
          fullName: form.get("fullName"),
          email: form.get("email"),
          password: form.get("password"),
        });

        setRecoveryCode(result.recoveryCode);
        setMode("saved-code");
        return;
      }

      await post("/api/auth", {
        action: "login",
        username: form.get("username"),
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
    mode === "register" ? "Set up your farm account." :
    mode === "forgot" ? "Enter the email address linked to your account." :
    mode === "reset" ? "Choose a new password." :
    mode === "offline" ? "Use the recovery code saved when your account was created or from Account Settings." :
    mode === "saved-code" ? "This code is shown only once. Save it somewhere safe before continuing." :
    "Welcome back. Enter your farm name and password.";

  return (
    <main className="auth-page">
      <section className="auth-visual">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/pexels-tomfisk-5269068.jpg" alt="Upland vegetable farm"/>
        <Brand/>
        <div>
          <h1>Introducing Look UpDrone</h1>
          <p>A drone-based system designed to help farmers in upland farming areas monitor crop health from above, detect possible diseases, and predict potential plant health problems.</p>
          <p>Watch your bitter gourd, chili, and tomato plants through your drone camera.</p>
        </div>
      </section>

      <section className="auth-side">
        <div className="auth-box">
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
              <button className="button button-primary" onClick={() => { window.location.href = "/"; }}>
                I saved my recovery code — continue
              </button>
            </div>
          ) : (
            <form onSubmit={submit} key={mode}>
              {(mode === "login" || mode === "register") && (
                <>
                  <label className="field">Farm name (username)
                    <input name="username" autoComplete="username" required minLength={3} maxLength={40} placeholder="Green Valley Farm"/>
                  </label>

                  {mode === "register" && (
                    <>
                      <label className="field">Full name
                        <input name="fullName" autoComplete="name" required minLength={2} maxLength={80} placeholder="Your full name"/>
                      </label>
                      <label className="field">Email address
                        <input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com"/>
                      </label>
                    </>
                  )}

                  <div className="field">
                    <label htmlFor="password">Password</label>
                    <span className="input-wrap">
                      <input id="password" name="password" type={visible ? "text" : "password"} autoComplete={mode === "register" ? "new-password" : "current-password"} required minLength={mode === "register" ? 8 : 1} maxLength={128} placeholder={mode === "register" ? "8 or more characters" : "Your password"}/>
                      <button type="button" className="icon-button" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"}>{visible ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
                    </span>
                    {mode === "login" && <a className="hint" href="/login?mode=forgot">Forgot password?</a>}
                  </div>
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
                  <label className="field">Farm name (username)<input name="username" required minLength={3} maxLength={40} autoComplete="username"/></label>
                  <label className="field">One-time recovery code<input name="recoveryCode" required autoComplete="off" spellCheck={false}/></label>
                  <label className="field">New password<input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password"/></label>
                  <label className="field">Confirm new password<input name="confirmPassword" type="password" required minLength={8} maxLength={128} autoComplete="new-password"/></label>
                </>
              )}

              {error && <div className="auth-error" role="alert">{error}</div>}
              {success && <div className="notice" role="status">{success}</div>}

              <button className="button button-primary" disabled={busy}>
                {busy ? <LoaderCircle size={18} className="spin"/> :
                  mode === "register" ? "Create account" :
                  mode === "forgot" ? "Send reset link" :
                  mode === "reset" || mode === "offline" ? "Update password" : "Log in"}
              </button>
            </form>
          )}

          {mode === "login" && (
            <>
              <p className="auth-switch">New here? <button type="button" onClick={() => changeMode("register")}>Create account</button></p>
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
