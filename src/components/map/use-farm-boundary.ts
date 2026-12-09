"use client";

import { useEffect, type RefObject } from "react";
import type { Map as LeafletMap } from "leaflet";
import type { BoundaryPoint } from "@/lib/farm-setup";

// Show the boundary saved during farm setup without affecting scan or drone layers.
export function useFarmBoundary(ready: boolean, mapRef: RefObject<LeafletMap | null>, points?: BoundaryPoint[] | null) {
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !points || points.length < 3) return;
    let removed = false;
    let layer: import("leaflet").Polygon | undefined;
    void import("leaflet").then(L => {
      if (removed) return;
      layer = L.polygon(points, { color: "#236448", weight: 3, fillOpacity: 0.12 }).addTo(map);
    });
    return () => { removed = true; if (layer) map.removeLayer(layer); };
  }, [ready, mapRef, points]);
}
