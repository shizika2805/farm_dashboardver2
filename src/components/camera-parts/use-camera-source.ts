"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { Detection, FarmData } from "@/lib/types";
import { errorName, recall, remember } from "./camera-helpers";
import type { FrameSource, Mode, Toast } from "./camera-types";

const SIZE = { width: { ideal: 1280 }, height: { ideal: 720 } };

interface Options {
  streamUrl: FarmData["settings"]["streamUrl"];
  compact: boolean;
  autoStart?: boolean;
  toast: Toast;
  recorderRef: RefObject<MediaRecorder | null>;
  resetSave: () => void;
  setBoxes: (boxes: Detection[]) => void;
  setModelNote: (note: string) => void;
}

// Starts and stops the camera: this device's camera or the Raspberry Pi stream.
export function useCameraSource({ streamUrl, compact, autoStart = false, toast, recorderRef, resetSave, setBoxes, setModelNote }: Options) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const alive = useRef(true);
  const modeRef = useRef<Mode>("off");
  const [mode, setModeState] = useState<Mode>("off");
  const [ready, setReady] = useState(false);
  const [ratio, setRatio] = useState(16 / 9);
  const [problem, setProblem] = useState("");
  const [cameras, setCameras] = useState<{ id: string; label: string }[]>([]);
  const [cameraId, setCameraId] = useState("");

  // When PI_CAMERA_URL is set on the server, the Raspberry Pi camera is built in and opens by itself.
  const piAuto = streamUrl === "/api/camera";
  const [piRetry, setPiRetry] = useState(0);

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
    resetSave();
    setProblem(reason);
    setMode("off");
  }, [recorderRef, resetSave, setBoxes, setModelNote, setMode, stopStream]);

  const startDevice = useCallback(async (deviceId?: string) => {
    resetSave();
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
  }, [resetSave, setMode, stopStream, turnOff]);

  const pickCamera = useCallback((id: string) => {
    remember("look-updrone-camera-id", id);
    void startDevice(id);
  }, [startDevice]);

  const startPi = useCallback(() => {
    if (!streamUrl) { toast("No Raspberry Pi camera is connected to this app.", true); return; }
    resetSave();
    stopStream();
    setProblem("");
    setReady(false);
    remember("look-updrone-pi-off", "0");
    setMode("pi");
  }, [streamUrl, resetSave, setMode, stopStream, toast]);

  useEffect(() => {
    alive.current = true;
    const saved = recall("look-updrone-camera");
    // The live view page opens straight into the camera. Elsewhere it resumes only if it was on.
    // It stays off after the farmer presses Turn off.
    if (piAuto && (autoStart || recall("look-updrone-pi-off") !== "1")) { setReady(false); setMode("pi"); }
    else if (saved === "device" || (autoStart && saved !== "pi") || (saved === null && !compact)) void startDevice();
    else if (saved === "pi" && streamUrl) setMode("pi");
    return () => {
      alive.current = false;
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    };
    // Runs once when the camera card appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getSource = useCallback((): FrameSource | null => {
    if (modeRef.current === "device") { const video = videoRef.current; if (video && video.videoWidth) return { el: video as CanvasImageSource, w: video.videoWidth, h: video.videoHeight }; }
    if (modeRef.current === "pi") { const image = imageRef.current; if (image && image.naturalWidth) return { el: image as CanvasImageSource, w: image.naturalWidth, h: image.naturalHeight }; }
    return null;
  }, []);

  return {
    videoRef,
    imageRef,
    alive,
    modeRef,
    mode,
    ready,
    setReady,
    ratio,
    setRatio,
    problem,
    setProblem,
    cameras,
    cameraId,
    piRetry,
    setPiRetry,
    piAuto,
    turnOff,
    startDevice,
    pickCamera,
    startPi,
    getSource,
  };
}