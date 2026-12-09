"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Camera, Check, ClipboardList, Leaf, MapPin, Sprout } from "lucide-react";
import { FarmBoundaryMap } from "@/components/farm-boundary-map";
import { validateFarmSetup, type BoundaryPoint } from "@/lib/farm-setup";
import { CROPS } from "@/lib/types";

const slides = [
  { icon: Sprout, title: "Welcome to LookUp Drone", text: "Keep track of your crops and farm records in one place." },
  { icon: Camera, title: "Check your crops", text: "Use the drone camera to check plants and save observations." },
  { icon: Leaf, title: "Check crop health", text: "See crop health summaries and findings that may need attention." },
  { icon: MapPin, title: "Find your observations", text: "See GPS locations and crop findings on the map." },
  { icon: ClipboardList, title: "Review your records", text: "See past checks, photos, and recordings in History." },
  { icon: Sprout, title: "You are in control", text: "Use Settings for account details and help. Always inspect crops before taking action." },
];

export default function FarmSetupScreen({ additionalFarm = false }: { additionalFarm?: boolean }) {
  const [step, setStep] = useState(additionalFarm ? slides.length : 0);
  const [farmName, setFarmName] = useState("");
  const [location, setLocation] = useState("");
  const [crops, setCrops] = useState<string[]>([]);
  const [points, setPoints] = useState<BoundaryPoint[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isSetup = step === slides.length;
  const slide = slides[Math.min(step, slides.length - 1)];
  const Icon = slide.icon;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const result = validateFarmSetup({ farmName, location, crops, boundary: points });
    if (!result.data) { setError(result.error || "Check your farm details."); return; }
    setBusy(true);
    try {
      const response = await fetch(additionalFarm ? "/api/farms" : "/api/setup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(result.data) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(response.status === 401 ? "Please log in before saving your farm." : data.error || "Could not save your farm. Try again.");
      window.location.href = "/";
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save your farm. Try again."); }
    finally { setBusy(false); }
  }

  return <main className="setup-page">
    <header className="setup-header"><strong>LookUp Drone</strong><span>{isSetup ? (additionalFarm ? "Add a farm" : "Farm setup") : `Getting started · ${step + 1} of ${slides.length}`}</span></header>
    {!isSetup ? <section className="setup-intro">
      <div className="setup-intro-icon"><Icon size={38}/></div>
      <p className="setup-eyebrow">GETTING STARTED</p>
      <h1>{slide.title}</h1>
      <p className="setup-intro-copy">{slide.text}</p>
      <div className="setup-dots" aria-label={`Step ${step + 1} of ${slides.length}`}>{slides.map((item, index) => <span key={item.title} className={step === index ? "active" : ""}/>)}</div>
      <div className="setup-intro-actions">
        {step > 0 && <button className="button" type="button" onClick={() => setStep(step - 1)}><ArrowLeft size={17}/> Back</button>}
        <button className="button button-primary" type="button" onClick={() => setStep(step + 1)}>{step === slides.length - 1 ? "Set up my farm" : "Next"}<ArrowRight size={17}/></button>
      </div>
      <button type="button" className="setup-skip" onClick={() => setStep(slides.length)}>Skip introduction</button>
    </section> : <section className="setup-content">
      <div className="setup-heading"><div className="setup-heading-icon"><Leaf size={23}/></div><div><p className="setup-eyebrow">{additionalFarm ? "NEW FARM" : "YOUR FIRST FARM"}</p><h1>{additionalFarm ? "Add a farm" : "Set up your farm"}</h1><p>Add your farm details before you start.</p></div></div>
      <form className="setup-form" onSubmit={save}>
        <section className="setup-card"><h2>Farm details</h2><p>Tell us about your farm.</p>
          <div className="setup-fields"><label className="field">Farm name<input value={farmName} onChange={event => setFarmName(event.target.value)} required minLength={3} maxLength={40} placeholder="Enter farm name"/></label>
          <label className="field">Location<input value={location} onChange={event => setLocation(event.target.value)} required minLength={2} maxLength={200} placeholder="Barangay, town or city"/></label></div>
        </section>
        <section className="setup-card"><h2>Crops grown</h2><p>Select all that you grow.</p><div className="setup-crops">{CROPS.map(crop => <label key={crop.id} className={`setup-crop ${crops.includes(crop.id) ? "selected" : ""}`}><input type="checkbox" checked={crops.includes(crop.id)} onChange={event => setCrops(event.target.checked ? [...crops, crop.id] : crops.filter(item => item !== crop.id))}/><span><strong>{crop.name}</strong><small>{crop.local}</small></span><Check size={18}/></label>)}</div></section>
        <section className="setup-card"><h2>Farm boundary</h2><p>Move the map to your farm, then tap its corners to draw a boundary.</p><FarmBoundaryMap points={points} onChange={setPoints}/></section>
        {error && <div className="error-banner" role="alert">{error}</div>}
        <div className="setup-save">{additionalFarm ? <a className="button" href="/"><ArrowLeft size={17}/> Cancel</a> : <button className="button" type="button" onClick={() => setStep(slides.length - 1)}><ArrowLeft size={17}/> Introduction</button>}<button className="button button-primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save and continue"}<ArrowRight size={17}/></button></div>
      </form>
    </section>}
  </main>;
}
