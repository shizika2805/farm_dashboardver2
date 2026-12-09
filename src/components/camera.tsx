"use client";
import { useRef, useState } from "react";
import { ArrowRight, Camera, Check, Circle, LoaderCircle, Maximize2, Minimize2, Power, Square, Video, VideoOff } from "lucide-react";
import { STATUS_COLORS, STATUS_LABELS, cropName, type CropFilter, type Detection, type FarmData, type HealthStatus } from "@/lib/types";
import { CropSelect } from "./ui";
import { uncertaintyLabel, remember } from "./camera-parts/camera-helpers";
import { useCameraCapture } from "./camera-parts/use-camera-capture";
import { useCameraFullscreen } from "./camera-parts/use-camera-fullscreen";
import { useCameraSource } from "./camera-parts/use-camera-source";
import { useDetectionLoop } from "./camera-parts/use-detection-loop";
import { useObservationSave } from "./camera-parts/use-observation-save";

const STATUSES: HealthStatus[] = ["healthy", "wilting", "disease", "pest"];

interface Props {
  data: FarmData;
  crop: CropFilter;
  onCropChange: (crop: CropFilter) => void;
  onOpen?: () => void;
  onRefresh: () => void;
  toast: (message: string, error?: boolean) => void;
  compact?: boolean;
  autoCapture?: boolean;
}

/**
 * The live view is this device's camera (phone, laptop, or a camera plugged into it).
 * A Raspberry Pi stream is offered only after an address has been saved in Settings.
 * There is no sample image, and boxes are drawn only from real model results.
 */
export function CameraPanel({ data, crop, onCropChange, onOpen, onRefresh, toast, compact = false, autoCapture = false }: Props) {
  const shownRef = useRef<Detection[]>([]);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const [boxes, setBoxes] = useState<Detection[]>([]);
  const [modelNote, setModelNote] = useState("");

  const { cameraCardRef, fullView, toggleFullView } = useCameraFullscreen(toast);

  const {
    saveRequestedRef, saveClientIdRef, savePending, setSavePending,
    saveMessage, setSaveMessage, resetSave, requestObservationSave,
  } = useObservationSave();

  const {
    videoRef, imageRef, alive, modeRef, mode, ready, setReady, ratio, setRatio,
    problem, setProblem, cameras, cameraId, piRetry, setPiRetry, piAuto,
    turnOff, startDevice, pickCamera, startPi, getSource,
  } = useCameraSource({
    streamUrl: data.settings.streamUrl,
    compact,
    autoStart: autoCapture,
    toast,
    recorderRef,
    resetSave,
    setBoxes,
    setModelNote,
  });

  useDetectionLoop({
    ready,
    mode,
    autoCapture,
    modelConnected: data.modelConnected,
    userId: data.user.id,
    farmId: data.user.farmId,
    getSource,
    onRefresh,
    toast,
    saveRequestedRef,
    saveClientIdRef,
    setSavePending,
    setSaveMessage,
    setBoxes,
    setModelNote,
  });

  const live = mode !== "off" && ready;
  const piFresh = !data.user.isDemo && !!data.telemetry && Date.now() - new Date(data.telemetry.updatedAt).getTime() < 45000;
  const shown: Detection[] = !live ? [] : data.modelConnected ? boxes : piFresh && data.telemetry
    ? data.telemetry.detections.map(d => (crop === "all" || d.crop === crop || d.crop === "unknown" ? d : { ...d, crop: "unknown" as const, status: "unknown" as const }))
    : [];
  shownRef.current = shown;
  const known = shown.filter(d => d.status !== "unknown");
  const note = !live || modelNote ? ""
    : data.modelConnected ? (autoCapture ? "Detection is on. A detected frame is saved at most every 30 seconds while this view is open." : "Detection is on. Press Save observation when the view shows the plant you checked.")
    : piFresh ? "Showing detections sent by your Raspberry Pi."
    : "Detection is off because no model is connected yet. The camera works now, and boxes will appear here once your model is connected.";

  const { busy, recording, seconds, capture, record } = useCameraCapture({
    data,
    shown,
    shownRef,
    getSource,
    alive,
    recorderRef,
    toast,
    onRefresh,
  });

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