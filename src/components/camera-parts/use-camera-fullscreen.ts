"use client";

import { useEffect, useRef, useState } from "react";
import type { Toast } from "./camera-types";

// Full view button logic for the camera card.
export function useCameraFullscreen(toast: Toast) {
  const cameraCardRef = useRef<HTMLElement | null>(null);
  const [fullView, setFullView] = useState(false);

  useEffect(() => {
    const syncFullView = () => setFullView(document.fullscreenElement === cameraCardRef.current);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.fullscreenElement) setFullView(false);
    };
    document.addEventListener("fullscreenchange", syncFullView);
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("fullscreenchange", syncFullView); document.removeEventListener("keydown", onKeyDown); };
  }, []);

  async function toggleFullView() {
    const panel = cameraCardRef.current;
    if (!panel) return;
    if (fullView && document.fullscreenElement !== panel) { setFullView(false); return; }
    try {
      if (document.fullscreenElement === panel) await document.exitFullscreen();
      else if (typeof panel.requestFullscreen === "function") await panel.requestFullscreen();
      else setFullView(true);
    } catch {
      // Embedded previews and some mobile browsers deny native fullscreen.
      setFullView(true);
      toast("Expanded camera view opened. Press Escape or the exit button to close it.");
    }
  }

  return { cameraCardRef, fullView, toggleFullView };
}