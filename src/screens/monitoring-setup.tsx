"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Camera, Check, MapPin, Radio, RefreshCw, ShieldCheck, Sprout, UserRound } from "lucide-react";
import { useMonitoringChecks } from "@/data/use-monitoring-checks";
import { CROPS, type Crop, type FarmData } from "@/lib/types";

type FarmOption = { id: string; name: string };
export function MonitoringSetup({ data, onBack, onBegin }: { data: FarmData; onBack: () => void; onBegin: (farmId: string, crop: Crop) => Promise<boolean> }) {
  const [starting, setStarting] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [farms, setFarms] = useState<FarmOption[]>([]);
  const [farmId, setFarmId] = useState("");
  const [crop, setCrop] = useState<Crop | "">("");
  const [operator, setOperator] = useState(false);
  const [inspected, setInspected] = useState(false);
  const [farmError, setFarmError] = useState(false);
  const { camera, gps, recheck } = useMonitoringChecks(data.settings.streamUrl, data.user.isDemo);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/farms", { cache: "no-store", signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error("Could not load farms");
      const result = await response.json();
      if (!Array.isArray(result.farms)) throw new Error("Invalid farm list");
      if (!controller.signal.aborted) { setFarms(result.farms); setFarmError(false); }
    }).catch(() => { if (!controller.signal.aborted) setFarmError(true); });
    return () => controller.abort();
  }, []);
  const fieldName = farms.find(farm => farm.id === farmId)?.name;
  const cropName = CROPS.find(item => item.id === crop)?.name;
  const areaComplete = !!fieldName && !!cropName;
  const readinessComplete = operator && inspected && camera === "connected" && gps === "available";
  const completedSteps = Number(areaComplete) + Number(readinessComplete);
  const areaProgress = (Number(!!fieldName) + Number(!!cropName)) / 2;
  const readinessProgress = (Number(operator) + Number(inspected) + Number(camera === "connected") + Number(gps === "available")) / 4;
  const progress = Math.round((areaProgress + readinessProgress) / 2 * 100);
  const checks = [
    { label: "Camera connection", icon: Camera, status: camera, detail: camera === "unavailable" ? "No verified camera frame — please check the camera." : undefined } as { label: string; icon: typeof Camera; status: string; detail?: string },
    { label: "GPS availability", icon: MapPin, status: gps, detail: gps === "unavailable" ? "GPS signal not available — please check the GPS device." : "Coordinates received; a current GPS fix cannot be verified." } as { label: string; icon: typeof MapPin; status: string; detail?: string },
  ];

  const blockedReasons: string[] = [];
  if (!fieldName) blockedReasons.push("Please select a field.");
  if (!cropName) blockedReasons.push("Please select a crop type.");
  if (!operator) blockedReasons.push("Please confirm operator is present.");
  if (!inspected) blockedReasons.push("Please confirm the drone was physically inspected.");
  if (camera !== "connected") blockedReasons.push("Camera is not connected — please check the camera connection.");
  if (gps !== "available") blockedReasons.push("GPS is not available — please check the GPS device.");

  return <div className="monitor-setup">
    <button className="monitor-back" type="button" onClick={onBack}><ArrowLeft size={18}/>Back to dashboard</button>
    <div className="monitor-heading"><div><p className="monitor-eyebrow">START MONITORING</p><h1>Pre-monitoring setup</h1><p>Three simple steps to begin.</p></div><span className="monitor-heading-icon" aria-hidden="true"><Sprout size={28}/></span></div>
    <div className="monitor-progress"><div className="monitor-progress-caption"><strong>Your progress</strong><span>{completedSteps} of 3 steps complete</span></div><div className="monitor-progress-track" role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-valuetext={`${completedSteps} of 3 steps complete, ${progress}% of setup completed`}><span style={{ width: `${progress}%` }}/></div><div className="monitor-progress-labels"><span className={step === 1 ? "is-current" : areaComplete ? "is-complete" : ""} aria-current={step === 1 ? "step" : undefined}>1. Field & crop</span><span className={step === 2 ? "is-current" : readinessComplete ? "is-complete" : ""} aria-current={step === 2 ? "step" : undefined}>2. Readiness</span><span className={step === 3 ? "is-current" : ""} aria-current={step === 3 ? "step" : undefined}>3. Begin</span></div></div>
    <div className="monitor-content">
      {step === 1 && <section className="monitor-section" aria-labelledby="monitor-area-title"><div className="monitor-step-heading"><span className="monitor-step-number">1</span><div><h2 id="monitor-area-title">Select monitoring area</h2><p>Choose one field and crop.</p></div></div>
        <div className="monitor-inputs">
          <label>Field<select value={farmId} onChange={event => setFarmId(event.target.value)}><option value="">Select field</option>{farms.map(farm => <option key={farm.id} value={farm.id}>{farm.name}</option>)}</select></label>
          <label>Crop type<select value={crop} onChange={event => setCrop(event.target.value as Crop | "")}><option value="">Select crop</option>{CROPS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        </div>
        {farmError && <p className="monitor-error" role="alert">Could not load fields. Check your connection and reopen setup.</p>}
        <div className="monitor-actions"><span className="monitor-action-hint">Select a field and crop to continue.</span><button type="button" className="monitor-next" disabled={!areaComplete} onClick={() => setStep(2)}>Continue to readiness <ArrowRight size={18}/></button></div>
      </section>}
      {step === 2 && <section className="monitor-section" aria-labelledby="monitor-ready-title"><div className="monitor-step-heading"><span className="monitor-step-number">2</span><div><h2 id="monitor-ready-title">Confirm readiness</h2><p>Confirm the first two checks yourself.</p></div><button type="button" className="monitor-recheck" onClick={recheck}><RefreshCw size={16}/>Check again</button></div>
        <div className="monitor-checklist">
          <label className="monitor-check-row"><input type="checkbox" checked={operator} onChange={event => setOperator(event.target.checked)}/><UserRound size={19}/><span className="monitor-check-name">Operator is present</span><span className={`monitor-check-status ${operator ? "is-ready" : ""}`}>{operator ? "Confirmed" : "Pending"}</span></label>
          <label className="monitor-check-row"><input type="checkbox" checked={inspected} onChange={event => setInspected(event.target.checked)}/><ShieldCheck size={19}/><span className="monitor-check-name">Drone physically inspected</span><span className={`monitor-check-status ${inspected ? "is-ready" : ""}`}>{inspected ? "Confirmed" : "Pending"}</span></label>
          {checks.map(({ label, icon: Icon, status, detail }) => <div className="monitor-check-row monitor-auto-check" key={label}><span className="monitor-auto-placeholder" aria-hidden="true">{status === "connected" ? <Check size={16}/> : ""}</span><Icon size={19}/><div className="monitor-check-name"><span>{label}</span>{detail && <small>{detail}</small>}</div><span className={`monitor-check-status ${status === "connected" ? "is-ready" : status === "unavailable" ? "is-unavailable" : ""}`}>{status === "checking" ? "Checking" : status === "connected" ? "Connected" : "Unavailable"}</span></div>)}
        </div>
        {!readinessComplete && blockedReasons.length > 0 && <div className="monitor-blocked"><strong>Cannot start monitoring yet.</strong><ul>{blockedReasons.map(r => <li key={r}>{r}</li>)}</ul></div>}
        <div className="monitor-actions"><button type="button" className="monitor-previous" onClick={() => setStep(1)}><ArrowLeft size={18}/>Back</button><button type="button" className="monitor-next" disabled={!operator || !inspected} onClick={() => setStep(3)}>Review setup <ArrowRight size={18}/></button></div>
      </section>}
      {step === 3 && <section className="monitor-section monitor-begin" aria-labelledby="monitor-begin-title"><div className="monitor-step-heading"><span className="monitor-step-number">3</span><div><h2 id="monitor-begin-title">Begin monitoring</h2><p>Selected for this setup</p></div></div>
        <dl className="monitor-selection"><div><dt>Field</dt><dd>{fieldName || "Not selected"}</dd></div><div><dt>Crop</dt><dd>{cropName || "Not selected"}</dd></div></dl>
        {!readinessComplete && <div className="monitor-blocked"><strong>Cannot start monitoring yet.</strong><ul>{blockedReasons.map(r => <li key={r}>{r}</li>)}</ul></div>}
        <p className="monitor-readiness-note">While the live view is open, a detected frame is saved at most every 30 seconds. A connected camera and model are required.</p>
        <div className="monitor-actions"><button type="button" className="monitor-previous" onClick={() => setStep(2)} disabled={starting}><ArrowLeft size={18}/>Back to readiness</button><button type="button" className="monitor-next" disabled={starting || !areaComplete || !operator || !inspected || camera !== "connected" || gps !== "available"} onClick={() => { if (!crop) return; setStarting(true); void onBegin(farmId, crop).finally(() => setStarting(false)); }}>{starting ? "Opening…" : "Open live camera"} <ArrowRight size={19}/></button></div>
      </section>}
    </div>
  </div>;
}
