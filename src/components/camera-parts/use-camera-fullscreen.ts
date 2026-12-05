"use client";

import { useEffect, useRef, useState } from "react";
import type { Toast } from "./camera-types";

// Full view button logic for the camera card.
export function useCameraFullscreen(toast: Toast) {
  const cameraCardRef = useRef<HTMLElement | null>(null);
  const [fullView, setFullView] = useState(false);

  useEffect(() => {
    const syncFullView = () => setFullView(document.fullscreenElement === cameraCardRef.current);
    document.addEventListener("fullscreenchange", syncFullView);
    return () => document.removeEventListener("fullscreenchange", syncFullView);
  }, []);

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

  return { cameraCardRef, fullView, toggleFullView };
}