"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { Detection, FarmData } from "@/lib/types";
import { queueLocalUpload } from "@/data/pending-uploads";
import { errorName, explain } from "./camera-helpers";
import type { FrameSource, Mode, Toast } from "./camera-types";

interface Options {
  ready: boolean;
  mode: Mode;
  autoCapture: boolean;
  modelConnected: FarmData["modelConnected"];
  userId: FarmData["user"]["id"];
  farmId: string;
  getSource: () => FrameSource | null;
  onRefresh: () => void;
  toast: Toast;
  saveRequestedRef: RefObject<boolean>;
  saveClientIdRef: RefObject<string | null>;
  setSavePending: (value: boolean) => void;
  setSaveMessage: (value: string) => void;
  setBoxes: (boxes: Detection[]) => void;
  setModelNote: (note: string) => void;
}

// Sends camera frames to the model and shows the boxes it finds.
export function useDetectionLoop({
  ready,
  mode,
  autoCapture,
  modelConnected,
  userId,
  farmId,
  getSource,
  onRefresh,
  toast,
  saveRequestedRef,
  saveClientIdRef,
  setSavePending,
  setSaveMessage,
  setBoxes,
  setModelNote,
}: Options) {
  const nextAutoCapture = useRef(0);
  // The model sees each saved frame itself, so its result and image stay linked.
  useEffect(() => {
    if (!ready || mode === "off" || !modelConnected) { setBoxes([]); return; }
    let stopped = false;
    let pending = false;
    if (autoCapture && !nextAutoCapture.current) nextAutoCapture.current = Date.now() + 30000;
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
        if (autoCapture && stableShown > 0 && !saveRequestedRef.current && Date.now() >= nextAutoCapture.current) {
          saveRequestedRef.current = true;
          saveClientIdRef.current = crypto.randomUUID();
          nextAutoCapture.current = Date.now() + 30000;
          setSavePending(true);
          setSaveMessage("Saving a timed observation…");
        }
        recordRequested = saveRequestedRef.current && stableShown > 0;
        recordClientId = recordRequested ? saveClientIdRef.current : null;
        frameDataUrl = canvas.toDataURL("image/jpeg", 0.85);
        const response = await fetch("/api/detect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image: frameDataUrl, farmId, record: recordRequested, clientId: recordClientId || undefined }) });
        const result = await response.json();
        if (stopped) return;
        if (!response.ok && response.status >= 500 && recordRequested && recordClientId && !result.savedCaptureId) {
          await queueLocalUpload({ id: recordClientId, userId, farmId, type: "observation", dataUrl: frameDataUrl, createdAt: Date.now() });
          if (saveClientIdRef.current === recordClientId) {
            saveRequestedRef.current = false;
            saveClientIdRef.current = null;
            setSavePending(false);
            setSaveMessage("Photo saved on this device. It will sync when the server is available; classification may need to be repeated.");
            toast("Observation photo saved on this device for sync.");
          }
        }
        if (!response.ok && response.status < 500 && response.status !== 429 && recordRequested && recordClientId === saveClientIdRef.current) {
          saveRequestedRef.current = false;
          saveClientIdRef.current = null;
          setSavePending(false);
          setSaveMessage(result.error || "Could not save the observation.");
          toast(result.error || "Could not save the observation.", true);
        }
        if (result.savedCaptureId && recordClientId === saveClientIdRef.current) {
          if (result.error && response.status >= 500 && recordClientId) {
            await queueLocalUpload({ id: recordClientId, userId, farmId, type: "observation", dataUrl: frameDataUrl, createdAt: Date.now() });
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
            await queueLocalUpload({ id: recordClientId, userId, farmId, type: "observation", dataUrl: frameDataUrl, createdAt: Date.now() });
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
  }, [ready, mode, autoCapture, modelConnected, userId, farmId, getSource, onRefresh, toast, saveRequestedRef, saveClientIdRef, setSavePending, setSaveMessage, setBoxes, setModelNote]);
}