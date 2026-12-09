"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { Detection, FarmData } from "@/lib/types";
import { queueLocalUpload } from "@/data/pending-uploads";
import { explain } from "./camera-helpers";
import { paint, takeSnapshot } from "./camera-drawing";
import type { FrameSource, Toast } from "./camera-types";

interface Options {
  data: FarmData;
  shown: Detection[];
  shownRef: RefObject<Detection[]>;
  getSource: () => FrameSource | null;
  alive: RefObject<boolean>;
  recorderRef: RefObject<MediaRecorder | null>;
  toast: Toast;
  onRefresh: () => void;
}

// Taking photos and recording short videos, and saving them.
export function useCameraCapture({ data, shown, shownRef, getSource, alive, recorderRef, toast, onRefresh }: Options) {
  const drawTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);

  // Stop any recording when the camera card goes away.
  useEffect(() => {
    return () => {
      if (drawTimer.current) clearInterval(drawTimer.current);
      if (stopTimer.current) clearTimeout(stopTimer.current);
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    };
  }, [recorderRef]);

  async function saveMedia(dataUrl: string, type: "capture" | "recording") {
    setBusy(true);
    const clientId = crypto.randomUUID();
    const linkedDetections = type === "capture" && data.modelConnected
      ? shown.filter(d => d.crop !== "unknown" && d.status !== "unknown")
      : [];
    let queueOnFailure = true;
    try {
      const response = await fetch("/api/captures", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dataUrl, type, clientId, farmId: data.user.farmId, detections: linkedDetections }) });
      const result = await response.json();
      if (response.status < 500) queueOnFailure = false;
      if (!response.ok) throw new Error(result.error);
      toast(type === "capture" ? "Photo saved. Find it in History." : "Recording saved. Find it in History.");
      onRefresh();
    } catch (error) {
      if (queueOnFailure && dataUrl.length <= 5_500_000) {
        try {
          await queueLocalUpload({ id: clientId, userId: data.user.id, farmId: data.user.farmId, type, dataUrl, createdAt: Date.now(), detections: linkedDetections });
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
    try { await saveMedia(takeSnapshot(getSource(), 1280, true, shownRef.current), "capture"); }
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
      const draw = () => { const source = getSource(); if (source) { ctx.drawImage(source.el, 0, 0, canvas.width, canvas.height); paint(ctx, canvas.width, canvas.height, shownRef.current); } };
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

  return { busy, recording, seconds, capture, record };
}