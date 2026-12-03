"use client";

import { useState } from "react";

type Report = { generatedAt: string; totalTests: number; passed: number; failed: number; notTested: number; passPercentage: number; records: { testCaseId: string; module: string; description: string; actualResult: string; status: string; durationMs: number; evidence?: string | null }[] };
type RunSummary = { module: string; generatedAt: string; totalTests: number; passed: number; failed: number; notTested: number; passPercentage: number };

export default function SystemTestingPage() {
  const [token, setToken] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [module, setModule] = useState("all");
  const [history, setHistory] = useState<RunSummary[]>([]);
  const [evidence, setEvidence] = useState("");

  async function load() {
    if (!token) { setMessage("Enter the configured system testing token."); return; }
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/system-testing?file=json", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not load report.");
      setReport(body);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not load report."); }
    finally { setBusy(false); }
  }

  async function run() {
    if (!token) { setMessage("Enter the configured system testing token."); return; }
    setBusy(true); setMessage("Running bounded, read only system checks…");
    try {
      const response = await fetch("/api/system-testing", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ module }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Test run failed.");
      setMessage(body.output || "Run complete."); await load(); await loadHistory();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Test run failed."); }
    finally { setBusy(false); }
  }

  async function loadHistory() {
    const response = await fetch("/api/system-testing?file=history", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    if (response.ok) setHistory(await response.json());
  }

  async function viewEvidence(reference: string) {
    const name = reference.split("/").pop() || "";
    const response = await fetch(`/api/system-testing?file=evidence&name=${encodeURIComponent(name)}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    const content = await response.text();
    if (!response.ok) { setMessage(content); return; }
    setEvidence(content);
  }

  async function download(file: string) {
    try {
      const response = await fetch(`/api/system-testing?file=${file}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) { const body = await response.json(); throw new Error(body.error || "Download failed."); }
      const blob = await response.blob(); const url = URL.createObjectURL(blob); const a = document.createElement("a");
      a.href = url; a.download = file === "pdf" ? "LookUpDrone_Test_Summary.pdf" : `LookUpDrone_System_Test_Report.${file}`; a.click(); URL.revokeObjectURL(url);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Download failed."); }
  }

  const styles: Record<string, React.CSSProperties> = {
    page: { minHeight: "100vh", background: "#f4f6f2", color: "#21372b", padding: "36px 20px", fontFamily: "Arial, sans-serif" },
    card: { maxWidth: 1050, margin: "0 auto", background: "white", border: "1px solid #dce5dc", borderRadius: 14, padding: 24 },
    button: { border: 0, borderRadius: 8, padding: "11px 16px", background: "#216442", color: "white", fontWeight: 700, cursor: "pointer", marginRight: 8, marginTop: 10 },
    input: { padding: 11, borderRadius: 8, border: "1px solid #b7c7b9", width: "min(100%, 420px)" },
  };

  return <main style={styles.page}><section style={styles.card}>
    <h1>System testing</h1>
    <p>Restricted read only checks for Look UpDrone. Configure <code>SYSTEM_TESTING_TOKEN</code> in the server environment before access.</p>
    <label htmlFor="testing-token">Access token</label><br />
    <input id="testing-token" style={styles.input} type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)} />
    <label htmlFor="testing-module">Module</label><br />
    <select id="testing-module" style={styles.input} value={module} onChange={e => setModule(e.target.value)}>
      {[["all","All available checks"],["image","Image acquisition"],["ml","Machine learning"],["camera","Camera"],["api","Backend and API"],["database","PostgreSQL"],["gps","GPS and telemetry"],["dashboard","Dashboard"],["performance","Performance"],["reliability","Reliability"]].map(([value,label]) => <option value={value} key={value}>{label}</option>)}
    </select>
    <div><button style={styles.button} disabled={busy} onClick={run}>Run selected checks</button><button style={styles.button} disabled={busy} onClick={load}>Load latest results</button><button style={styles.button} disabled={busy} onClick={loadHistory}>Load run history</button></div>
    {message && <pre style={{ whiteSpace: "pre-wrap", background: "#f3f6f2", padding: 12, borderRadius: 8 }}>{message}</pre>}
    {report && <>
      <h2>Latest run</h2><p>Generated {new Date(report.generatedAt).toLocaleString()} · Pass percentage {report.passPercentage}%</p>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>{[["Total",report.totalTests], ["Passed",report.passed], ["Failed",report.failed], ["Not tested",report.notTested]].map(([name,value]) => <div key={name} style={{ border: "1px solid #dce5dc", padding: 14, borderRadius: 9, minWidth: 100 }}><strong>{name}</strong><div>{value}</div></div>)}</div>
      <h2>Export report</h2><div>{["xlsx","csv","json","pdf"].map(file => <button style={styles.button} key={file} onClick={() => download(file)}>{file.toUpperCase()}</button>)}</div>
      <h2>Test results</h2><div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}><thead><tr>{["ID","Module","Test","Actual result","Status","Duration","Evidence"].map(h => <th key={h} style={{ textAlign: "left", borderBottom: "1px solid #ccd8cd", padding: 9 }}>{h}</th>)}</tr></thead><tbody>{report.records.map(r => <tr key={r.testCaseId}>{[r.testCaseId,r.module,r.description,r.actualResult,r.status,`${r.durationMs} ms`].map((v,i) => <td key={i} style={{ borderBottom: "1px solid #e5ebe5", padding: 9 }}>{v}</td>)}<td style={{ borderBottom: "1px solid #e5ebe5", padding: 9 }}>{r.evidence?.startsWith("LookUpDrone_Test_Evidence/") ? <button style={{ ...styles.button, marginTop: 0 }} onClick={() => viewEvidence(r.evidence!)}>View</button> : r.evidence || "—"}</td></tr>)}</tbody></table></div>
      {evidence && <><h3>Evidence detail</h3><pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", background: "#f3f6f2", padding: 14, borderRadius: 8 }}>{evidence}</pre></>}
    </>}
    {history.length > 0 && <><h2>Execution history</h2><table style={{ width: "100%", borderCollapse: "collapse" }}><thead><tr>{["Time","Module","Total","Passed","Failed","Not tested"].map(h => <th key={h} style={{ textAlign: "left", borderBottom: "1px solid #ccd8cd", padding: 9 }}>{h}</th>)}</tr></thead><tbody>{[...history].reverse().map((run,i) => <tr key={`${run.generatedAt}-${i}`}>{[new Date(run.generatedAt).toLocaleString(),run.module,run.totalTests,run.passed,run.failed,run.notTested].map((v,j) => <td key={j} style={{ borderBottom: "1px solid #e5ebe5", padding: 9 }}>{v}</td>)}</tr>)}</tbody></table></>}
  </section></main>;
}
