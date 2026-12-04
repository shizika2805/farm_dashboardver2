"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { Map as LeafletMap } from "leaflet";

// Fullscreen button logic for the map card.
export function useFullscreen(mapRef: RefObject<LeafletMap | null>) {
  const mapCardRef = useRef<HTMLElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Handle browser fullscreen changes, including the Escape key.
  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(
        document.fullscreenElement === mapCardRef.current
      );

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          mapRef.current?.invalidateSize({
            pan: false,
          });
        });
      });
    }

    document.addEventListener(
      "fullscreenchange",
      handleFullscreenChange
    );

    return () => {
      document.removeEventListener(
        "fullscreenchange",
        handleFullscreenChange
      );
    };
  }, [mapRef]);

  // Enter or exit fullscreen.
  async function toggleFullscreen() {
    const element = mapCardRef.current;

    if (!element) return;

    try {
      if (document.fullscreenElement === element) {
        await document.exitFullscreen();
      } else if (!document.fullscreenElement) {
        if (typeof element.requestFullscreen !== "function") {
          console.error(
            "Fullscreen is not supported by this browser."
          );
          return;
        }

        await element.requestFullscreen();
      }
    } catch (error) {
      console.error(
        "Unable to change map fullscreen mode:",
        error
      );
    }
  }

  return { mapCardRef, isFullscreen, toggleFullscreen };
}