"use client";

import { useEffect, type RefObject } from "react";
import type { LayerGroup, Map as LeafletMap } from "leaflet";
import type { FarmData, Scan } from "@/lib/types";
import { drawDroneMarker } from "./drone-marker";
import { drawScanMarkers } from "./scan-markers";

interface MapMarkerOptions {
  ready: boolean;
  mapRef: RefObject<LeafletMap | null>;
  scanLayerRef: RefObject<LayerGroup | null>;
  droneLayerRef: RefObject<LayerGroup | null>;
  centeredRef: RefObject<boolean>;
  scans: Scan[];
  data: FarmData;
  hasDroneGps: boolean;
  latitude: number;
  longitude: number;
}

// Keeps the scan markers and the drone marker up to date.
export function useMapMarkers({
  ready,
  mapRef,
  scanLayerRef,
  droneLayerRef,
  centeredRef,
  scans,
  data,
  hasDroneGps,
  latitude,
  longitude,
}: MapMarkerOptions) {
  // Render the current farmer's scan observations.
  useEffect(() => {
    if (!ready) return;

    void import("leaflet").then((L) => {
      const layer = scanLayerRef.current;
      if (!layer) return;

      drawScanMarkers(L, layer, scans);
    });
  }, [ready, scans, data.user.isDemo, scanLayerRef]);

  // Update the drone marker whenever Raspberry Pi GPS changes.
  useEffect(() => {
    if (!ready) return;

    void import("leaflet").then((L) => {
      const layer = droneLayerRef.current;
      const map = mapRef.current;

      if (!layer || !map) return;

      layer.clearLayers();

      if (!hasDroneGps) return;

      const dronePosition: [number, number] = [latitude, longitude];

      // Center automatically on the first valid GPS position.
      if (!centeredRef.current) {
        map.setView(dronePosition, 17);
        centeredRef.current = true;
      }

      drawDroneMarker(
        L,
        layer,
        dronePosition,
        data.telemetry?.updatedAt
      );
    });
  }, [
    ready,
    hasDroneGps,
    latitude,
    longitude,
    data.telemetry?.updatedAt,
    mapRef,
    droneLayerRef,
    centeredRef,
  ]);
}