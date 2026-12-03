"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Camera, Check, Circle, LoaderCircle, Maximize2, Minimize2, Power, Square, Video, VideoOff } from "lucide-react";
import { STATUS_COLORS, STATUS_LABELS, cropName, type CropFilter, type Detection, type FarmData, type HealthStatus } from "@/lib/types";
import { CropSelect } from "./ui";
import { queueLocalUpload } from "@/lib/pending-uploads";

type Mode = "off" | "device" | "pi";
const STATUSES: HealthStatus[] = ["healthy", "wilting", "disease", "pest"];
const SIZE = { width: { ideal: 1280 }, height: { ideal: 720 } };

interface Props {
  data: FarmData;
  crop: CropFilter;
  onCropChange: (crop: CropFilter) => void;
  onOpen?: () => void;
  onRefresh: () => void;
  toast: (message: string, error?: boolean) => void;
  compact?: boolean;
}

function errorName(error: unknown) {
  return error && typeof error === "object" && "name" in error ? String((error as { name: unknown }).name) : "";
}
function explain(error: unknown, fallback: string) {
  if (errorName(error) === "SecurityError") return "This stream does not allow saving pictures. Turn on CORS for this site on the Raspberry Pi stream.";
  return error instanceof Error && error.message ? error.message : fallback;
}
function uncertaintyLabel(reason?: string) {
  if (reason === "no_leaf") return "No clear leaf detected";
  if (reason === "crop_not_clear") return "Crop not clear";
  if (reason === "ambiguous_class") return "Similar class scores";
  if (reason === "low_confidence") return "Low confidence";
  return "Needs review";
}
function remember(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* storage can be unavailable in private mode */ }
}
function recall(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

/**
 * The live view is this device's camera (phone, laptop, or a camera plugged into it).
 * A Raspberry Pi stream is offered only after an address has been saved in Settings.
 * There is no sample image, and boxes are drawn only from real model results.
 */
export function CameraPanel({ data, crop, onCropChange, onOpen, onRefresh, toast, compact = false }: Props) {
  const cameraCardRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const drawTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);
  const modeRef = useRef<Mode>("off");
  const shownRef = useRef<Detection[]>([]);
  const saveRequestedRef = useRef(false);
  const saveClientIdRef = useRef<string | null>(null);
  const [mode, setModeState] = useState<Mode>("off");
  const [fullView, setFullView] = useState(false);
  const [ready, setReady] = useState(false);
  const [ratio, setRatio] = useState(16 / 9);
  const [problem, setProblem] = useState("");
  const [cameras, setCameras] = useState<{ id: string; label: string }[]>([]);
  const [cameraId, setCameraId] = useState("");
  const [boxes, setBoxes] = useState<Detection[]>([]);
  const [modelNote, setModelNote] = useState("");
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [savePending, setSavePending] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  // When PI_CAMERA_URL is set on the server, the Raspberry Pi camera is built in and opens by itself.
  const piAuto = data.settings.streamUrl === "/api/camera";
  const [piRetry, setPiRetry] = useState(0);

  useEffect(() => {
    const syncFullView = () => setFullView(document.fullscreenElement === cameraCardRef.current);
    document.addEventListener("fullscreenchange", syncFullView);
    return () => document.removeEventListener("fullscreenchange", syncFullView);
  }, []);

  const setMode = useCallback((next: Mode) => {
    modeRef.current = next;
    setModeState(next);
    remember("look-updrone-camera", next);
  }, []);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const turnOff = useCallback((reason = "") => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    stopStream();
    setReady(false);
    setBoxes([]);
    setModelNote("");
    saveRequestedRef.current = false;
    saveClientIdRef.current = null;
    setSavePending(false);
    setSaveMessage("");
    setProblem(reason);
    setMode("off");
  }, [setMode, stopStream]);

  const startDevice = useCallback(async (deviceId?: string) => {
    saveRequestedRef.current = false;
    saveClientIdRef.current = null;
    setSavePending(false);
    setSaveMessage("");
    setProblem("");
    if (!navigator.mediaDevices?.getUserMedia) { setProblem("This browser cannot open a camera. Try Chrome, Edge, or Safari on a secure (https) page."); return; }
    const wanted = deviceId || recall("look-updrone-camera-id") || undefined;
    const anyCamera = { video: { ...SIZE, facingMode: { ideal: "environment" } }, audio: false };
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(wanted ? { video: { ...SIZE, deviceId: { exact: wanted } }, audio: false } : anyCamera);
      } catch (error) {
        // The camera used last time may be unplugged: fall back to whichever camera is available.
        if (!wanted || !["OverconstrainedError", "NotFoundError"].includes(errorName(error))) throw error;
        stream = await navigator.mediaDevices.getUserMedia(anyCamera);
      }
      if (!alive.current) { stream.getTracks().forEach(track => track.stop()); return; }
      stopStream();
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      track?.addEventListener("ended", () => { if (alive.current && streamRef.current === stream) turnOff("The camera was disconnected."); });
      setReady(false);
      setMode("device");
      const video = videoRef.current;
      if (video) { video.srcObject = stream; void video.play().catch(() => undefined); }
      setCameraId(track?.getSettings().deviceId || "");
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (alive.current) setCameras(devices.filter(device => device.kind === "videoinput" && device.deviceId).map((device, index) => ({ id: device.deviceId, label: device.label || `Camera ${index + 1}` })));
      } catch { /* the camera picker is optional */ }
    } catch (error) {
      if (!alive.current) return;
      const name = errorName(error);
      turnOff(name === "NotAllowedError" ? "Camera access is blocked. Allow the camera for this site in your browser, then press Turn on camera." : name === "NotFoundError" ? "No camera was found on this device." : "The camera could not start. Close other apps that use it and try again.");
    }
  }, [setMode, stopStream, turnOff]);

  const pickCamera = useCallback((id: string) => {
    remember("look-updrone-camera-id", id);
    void startDevice(id);
  }, [startDevice]);

  const startPi = useCallback(() => {
    if (!data.settings.streamUrl) { toast("No Raspberry Pi camera is connected to this app.", true); return; }
    saveRequestedRef.current = false;
    saveClientIdRef.current = null;
    setSavePending(false);
    setSaveMessage("");
    stopStream();
    setProblem("");
    setReady(false);
    remember("look-updrone-pi-off", "0");
    setMode("pi");
  }, [data.settings.streamUrl, setMode, stopStream, toast]);

  useEffect(() => {
    alive.current = true;
    const saved = recall("look-updrone-camera");
    // The live view page opens straight into the camera. Elsewhere it resumes only if it was on.
    // It stays off after the farmer presses Turn off.
    if (piAuto && recall("look-updrone-pi-off") !== "1") { setReady(false); setMode("pi"); }
    else if (saved === "device" || (saved === null && !compact)) void startDevice();
    else if (saved === "pi" && data.settings.streamUrl) setMode("pi");
    return () => {
      alive.current = false;
      if (drawTimer.current) clearInterval(drawTimer.current);
      if (stopTimer.current) clearTimeout(stopTimer.current);
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    };
    // Runs once when the camera card appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getSource = useCallback(() => {
    if (modeRef.current === "device") { const video = videoRef.current; if (video && video.videoWidth) return { el: video as CanvasImageSource, w: video.videoWidth, h: video.videoHeight }; }
    if (modeRef.current === "pi") { const image = imageRef.current; if (image && image.naturalWidth) return { el: image as CanvasImageSource, w: image.naturalWidth, h: image.naturalHeight }; }
    return null;
  }, []);


  // Check frames continuously for display; save only when the farmer requests an observation.
  useEffect(() => {
    if (!ready || mode === "off" || !data.modelConnected) { setBoxes([]); return; }
    let stopped = false;
    let pending = false;
    const voteHistory: string[][] = [];
    let stableShown = 0;
    const canvas = document.createElement("canvas");
    const tick = async () => {
      if (pending || stopped || document.hidden) return;
      const source = getSource();
      if (!source) return;
      pending = true;
      let frameDataUrl = "";
      let recordRequested = false;
      let recordClientId: string | null = null;
      try {
        canvas.width = 640;
        canvas.height = Math.max(1, Math.round(640 * source.h / source.w));
        canvas.getContext("2d")?.drawImage(source.el, 0, 0, canvas.width, canvas.height);
        recordRequested = saveRequestedRef.current && stableShown > 0;
        recordClientId = recordRequested ? saveClientIdRef.current : null;
        frameDataUrl = canvas.toDataURL("image/jpeg", 0.85);
        const response = await fetch("/api/detect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image: frameDataUrl, record: recordRequested, clientId: recordClientId || undefined }) });
        const result = await response.json();
        if (stopped) return;
        if (!response.ok && response.status >= 500 && recordRequested && recordClientId && !result.savedCaptureId) {
          await queueLocalUpload({ id: recordClientId, userId: data.user.id, type: "observation", dataUrl: frameDataUrl, createdAt: Date.now() });
          if (saveClientIdRef.current === recordClientId) {
            saveRequestedRef.current = false;
            saveClientIdRef.current = null;
            setSavePending(false);
            setSaveMessage("Photo saved on this device. It will sync when the server is available; classification may need to be repeated.");
            toast("Observation photo saved on this device for sync.");
          }
        }
        if (result.savedCaptureId && recordClientId === saveClientIdRef.current) {
          if (result.error && response.status >= 500 && recordClientId) {
            await queueLocalUpload({ id: recordClientId, userId: data.user.id, type: "observation", dataUrl: frameDataUrl, createdAt: Date.now() });
          }
          saveRequestedRef.current = false;
          saveClientIdRef.current = null;
          setSavePending(false);
          setSaveMessage(result.error
            ? result.error
            : result.recorded > 0
              ? `Photo and ${result.recorded} observation${result.recorded === 1 ? "" : "s"} saved to History.`
            : "Photo saved to History. The classification was unavailable or uncertain.");
          toast(result.error || (result.recorded > 0 ? "Photo and observation saved." : "Photo saved. Classification needs review."), !!result.error);
          onRefresh();
        }
        if (response.ok && result.connected) {
          stableShown = result.detections.length;
          setBoxes(result.detections); setModelNote("");
        }
        else if (response.status !== 429) { setBoxes([]); setModelNote(result.error || "Detection is not available right now."); }
      } catch (error) {
        if (stopped) return;
        if (recordRequested && frameDataUrl && recordClientId) {
          try {
            await queueLocalUpload({ id: recordClientId, userId: data.user.id, type: "observation", dataUrl: frameDataUrl, createdAt: Date.now() });
            if (saveClientIdRef.current === recordClientId) {
              saveRequestedRef.current = false;
              saveClientIdRef.current = null;
              setSavePending(false);
              setSaveMessage("Photo saved on this device. It will sync when the connection returns; classification may need to be repeated.");
            }
            toast("Observation photo saved on this device for sync.");
          } catch (storageError) {
            toast(explain(storageError, "Could not save the photo on this device."), true);
          }
        }
        setBoxes([]);
        setModelNote(explain(error, "Detection is not available right now."));
        if (errorName(error) === "SecurityError") stopped = true;
      } finally { pending = false; }
    };
    void tick();
    const timer = setInterval(tick, 700);
    return () => { stopped = true; clearInterval(timer); };
  }, [ready, mode, data.modelConnected, data.user.id, getSource, onRefresh, toast]);

  const live = mode !== "off" && ready;
  const piFresh = !data.user.isDemo && !!data.telemetry && Date.now() - new Date(data.telemetry.updatedAt).getTime() < 45000;
  const shown: Detection[] = !live ? [] : data.modelConnected ? boxes : piFresh && data.telemetry
    ? data.telemetry.detections.map(d => (crop === "all" || d.crop === crop || d.crop === "unknown" ? d : { ...d, crop: "unknown" as const, status: "unknown" as const }))
    : [];
  shownRef.current = shown;
  const known = shown.filter(d => d.status !== "unknown");
  const note = !live || modelNote ? ""
    : data.modelConnected ? "Detection is on. Press Save observation when the view shows the plant you checked."
    : piFresh ? "Showing detections sent by your Raspberry Pi."
    : "Detection is off because no model is connected yet. The camera works now, and boxes will appear here once your model is connected.";

  function requestObservationSave() {
    if (savePending) {
      saveRequestedRef.current = false;
      saveClientIdRef.current = null;
      setSavePending(false);
      setSaveMessage("Save cancelled.");
      return;
    }
    saveRequestedRef.current = true;
    saveClientIdRef.current = crypto.randomUUID();
    setSavePending(true);
    setSaveMessage("Hold one plant steady. It will save after a clear result.");
  }

  function paint(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const size = Math.max(12, Math.round(w / 60));
    ctx.font = `600 ${size}px sans-serif`;
    for (const d of shownRef.current) {
      // Only draw localized damage/disease detections as region boxes.
      // Whole-leaf classes remain available to the health/history system.
      const labelName = (d.disease || "").toLowerCase();

      // Show both whole-leaf detections and localized damage detections.
      // Keep the confidence check to reduce weak predictions.
      if (d.confidence < 45) continue;

      const knownLeafOrDamage =
        /healthy|diseased|wilting|pest-damaged|disease spot|insect bite|chewed|early blight|late blight|leaf miner|leaf mold|mosaic virus|septoria|spider mites|yellow leaf curl virus/.test(labelName);

      if (!knownLeafOrDamage) continue;

      const [x, y, bw, bh] = d.box;
      const color = STATUS_COLORS[d.status];
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(2, w / 400);
      ctx.strokeRect(x * w, y * h, bw * w, bh * h);
      const health = d.disease
        ? `${STATUS_LABELS[d.status]}: ${d.disease}`
        : STATUS_LABELS[d.status];
      const label = `${d.crop === "unknown" ? "Crop unverified" : cropName(d.crop)} · ${health} ${Math.round(d.confidence)}%`;
      const top = Math.max(0, y * h - size - 10);
      ctx.fillStyle = color;
      ctx.fillRect(x * w, top, ctx.measureText(label).width + 12, size + 10);
      ctx.fillStyle = "#fff";
      ctx.fillText(label, x * w + 6, top + size + 2);
    }
  }

  function snapshot(maxWidth: number, withBoxes: boolean) {
    const source = getSource();
    if (!source) throw new Error("The camera is not ready yet.");
    const scale = Math.min(1, maxWidth / source.w);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(source.w * scale);
    canvas.height = Math.round(source.h * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser cannot capture pictures.");
    ctx.drawImage(source.el, 0, 0, canvas.width, canvas.height);
    if (withBoxes) paint(ctx, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.86);
  }

  async function saveMedia(dataUrl: string, type: "capture" | "recording") {
    setBusy(true);
    const clientId = crypto.randomUUID();
    const linkedDetections = type === "capture" && data.modelConnected
      ? shown.filter(d => d.crop !== "unknown" && d.status !== "unknown")
      : [];
    let queueOnFailure = true;
    try {
      const response = await fetch("/api/captures", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dataUrl, type, clientId, detections: linkedDetections }) });
      const result = await response.json();
      if (response.status < 500) queueOnFailure = false;
      if (!response.ok) throw new Error(result.error);
      toast(type === "capture" ? "Photo saved. Find it in History." : "Recording saved. Find it in History.");
      onRefresh();
    } catch (error) {
      if (queueOnFailure && dataUrl.length <= 5_500_000) {
        try {
          await queueLocalUpload({ id: clientId, userId: data.user.id, type, dataUrl, createdAt: Date.now(), detections: linkedDetections });
          toast("Saved on this device. It will sync when the connection returns.");
          return;
        } catch (storageError) {
          toast(explain(storageError, "Could not save the photo on this device."), true);
          return;
        }
      }
      toast(explain(error, "Could not save. Please try again."), true);
    }
    finally { setBusy(false); }
  }

  async function capture() {
    try { await saveMedia(snapshot(1280, true), "capture"); }
    catch (error) { toast(explain(error, "Could not take the photo."), true); }
  }

  function record() {
    if (recording) { recorderRef.current?.stop(); return; }
    try {
      const first = getSource();
      if (!first) throw new Error("The camera is not ready yet.");
      if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported("video/webm")) throw new Error("Recording is not supported in this browser. Try Chrome or Edge.");
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = Math.max(2, Math.round(640 * first.h / first.w));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("This browser cannot record video.");
      const draw = () => { const source = getSource(); if (source) { ctx.drawImage(source.el, 0, 0, canvas.width, canvas.height); paint(ctx, canvas.width, canvas.height); } };
      draw();
      const stream = canvas.captureStream(12);
      const recorder = new MediaRecorder(stream, { mimeType: "video/webm", videoBitsPerSecond: 800000 });
      const chunks: Blob[] = [];
      const started = Date.now();
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        if (drawTimer.current) clearInterval(drawTimer.current);
        if (stopTimer.current) clearTimeout(stopTimer.current);
        stream.getTracks().forEach(track => track.stop());
        if (!alive.current) return;
        setRecording(false);
        const reader = new FileReader();
        reader.onload = () => { void saveMedia(reader.result as string, "recording"); };
        reader.readAsDataURL(new Blob(chunks, { type: "video/webm" }));
      };
      drawTimer.current = setInterval(() => { draw(); setSeconds(Math.floor((Date.now() - started) / 1000)); }, 83);
      stopTimer.current = setTimeout(() => { if (recorder.state === "recording") recorder.stop(); }, 15000);
      recorderRef.current = recorder;
      recorder.start(1000);
      setSeconds(0);
      setRecording(true);
      toast("Recording. It stops by itself after 15 seconds.");
    } catch (error) { toast(explain(error, "Could not start recording."), true); }
  }

  async function toggleFullView() {
    const panel = cameraCardRef.current;
    if (!panel) return;
    try {
      if (document.fullscreenElement === panel) await document.exitFullscreen();
      else await panel.requestFullscreen();
    } catch {
      toast("Full-screen view is not available in this browser. Try pressing F11.", true);
    }
  }

  const stageStyle = ratio >= 16 / 9 ? { width: "100%", aspectRatio: String(ratio) } : { height: "100%", aspectRatio: String(ratio) };

  return (
    <section ref={cameraCardRef} className={`panel camera-card${fullView ? " camera-full-view" : ""}`}>
      <div className="panel-heading">
        <div className="heading-with-icon"><Video size={20}/><h2>Drone live view</h2></div>
        {compact && onOpen
          ? <button className="text-button" onClick={onOpen}>Open live view<ArrowRight size={15}/></button>
          : <div className="camera-heading-actions">
              {mode !== "off" && <button className="button button-compact" onClick={() => void toggleFullView()} aria-label={fullView ? "Exit full-screen camera" : "Open full-screen camera"} title={fullView ? "Exit full view" : "Full view"}>
                {fullView ? <Minimize2 size={15}/> : <Maximize2 size={15}/>} {fullView ? "Exit full view" : "Full view"}
              </button>}
              {mode !== "off" && <button className="button button-compact" onClick={() => { if (piAuto) remember("look-updrone-pi-off", "1"); turnOff(); }}><Power size={15}/>Turn off</button>}
            </div>}
      </div>

      <div className="camera-frame">
        <div className="camera-stage" style={stageStyle} hidden={mode === "off"}>
          <video ref={videoRef} hidden={mode !== "device"} muted playsInline autoPlay aria-label="Live camera"
            onLoadedMetadata={event => { const video = event.currentTarget; if (video.videoWidth) { setRatio(video.videoWidth / video.videoHeight); setReady(true); } }}/>
          {mode === "pi" && (
            <img ref={imageRef} src={piAuto ? `${data.settings.streamUrl}?r=${piRetry}` : data.settings.streamUrl} crossOrigin="anonymous" alt="Live Raspberry Pi camera"
              onLoad={event => { const image = event.currentTarget; if (image.naturalWidth) { setRatio(image.naturalWidth / image.naturalHeight); setReady(true); setProblem(""); } }}
              onError={() => { if (!piAuto) { turnOff("The Raspberry Pi stream could not be loaded. Check the camera address, the network, and that the stream allows this site (CORS)."); return; } setReady(false); setProblem("Connecting to the Raspberry Pi camera…"); window.setTimeout(() => { if (alive.current && modeRef.current === "pi") setPiRetry(n => n + 1); }, 3000); }}/>
          )}
          {shown.map((d, index) => (
            <div key={index} className={`detection-box ${d.box[1] < 0.09 ? "label-inside" : ""}`} style={{ left: `${d.box[0] * 100}%`, top: `${d.box[1] * 100}%`, width: `${d.box[2] * 100}%`, height: `${d.box[3] * 100}%`, borderColor: STATUS_COLORS[d.status], borderStyle: d.status === "unknown" ? "dashed" : "solid" }}>
              <span style={{ background: STATUS_COLORS[d.status] }}>{d.crop === "unknown" ? `Needs review · ${uncertaintyLabel(d.reason)}` : `${cropName(d.crop)} · ${STATUS_LABELS[d.status]}${d.disease ? `: ${d.disease}` : ""}`} {Math.round(d.confidence)}%</span>
            </div>
          ))}
        </div>
        {mode !== "off" && !ready && <div className="camera-wait"><LoaderCircle size={20} className="spin"/>{mode === "pi" && problem ? problem : "Starting camera…"}</div>}
        {live && <span className="camera-tag"><i/>LIVE{mode === "pi" ? " · Raspberry Pi" : ""}</span>}
        {recording && <span className="camera-tag camera-rec"><i/>REC {seconds}s</span>}
        {mode === "off" && (
          <div className="camera-empty">
            <VideoOff size={32}/>
            <h3>Camera is off</h3>
            <p>{problem || "Turn on the camera to see your field live."}</p>
            <div className="camera-empty-actions">
              <button className="button button-primary" onClick={() => (piAuto ? startPi() : void startDevice())}><Video size={17}/>{piAuto ? "Turn on Raspberry Pi camera" : "Turn on camera"}</button>
            </div>
            {data.settings.streamUrl && <button className="camera-alt" onClick={piAuto ? () => void startDevice() : startPi}>{piAuto ? "Use this phone or laptop camera instead" : "Use the Raspberry Pi stream instead"}</button>}
          </div>
        )}
      </div>

      {!compact && (
        <>
          <div className="camera-controls">
            <button className="button button-primary" onClick={() => void capture()} disabled={!live || busy || recording}><Camera size={17}/>Capture</button>
            <button className="button" onClick={requestObservationSave} disabled={!live || !data.modelConnected || busy || recording}>{savePending ? "Cancel save" : <><Check size={16}/>Save observation</>}</button>
            <button className={`button ${recording ? "button-recording" : ""}`} onClick={record} disabled={!live || busy}>
              {recording ? <Square size={14} fill="currentColor"/> : <Circle size={14} className="record-dot"/>}{recording ? "Stop" : "Record"}
            </button>
            <div className="camera-options">
              {mode === "device" && cameras.length > 1 && (
                <div className="camera-crop"><span>Camera</span>
                  <select className="plain-select" style={{ maxWidth: 200 }} aria-label="Choose camera" value={cameraId} onChange={event => pickCamera(event.target.value)} disabled={recording}>
                    {cameras.map(camera => <option key={camera.id} value={camera.id}>{camera.label}</option>)}
                  </select>
                </div>
              )}
              <div className="camera-crop"><span>Detect</span><CropSelect value={crop} onChange={onCropChange} allLabel="Select Crops"/></div>
            </div>
          </div>
          {saveMessage && <p className="camera-note" role="status">{saveMessage}</p>}
          <div className="health-bar" role="group" aria-label="Health of plants in the current camera view">
            {STATUSES.map(status => (
              <div key={status}>
                <strong>{known.length ? `${Math.round(known.filter(d => d.status === status).length / known.length * 100)}%` : "—"}</strong>
                <span><i style={{ background: STATUS_COLORS[status] }}/>{STATUS_LABELS[status]}</span>
              </div>
            ))}
          </div>
        </>
      )}
      {note && <p className="camera-note">{note}</p>}
    </section>
  );
}
