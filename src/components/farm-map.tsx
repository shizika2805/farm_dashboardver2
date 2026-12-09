"use client";

import {
  LocateFixed,
  MapPin,
  Maximize2,
  Minimize2,
} from "lucide-react";
import type { FarmData, Scan } from "@/lib/types";
import { useFullscreen } from "./map/use-fullscreen";
import { useLeafletMap } from "./map/use-leaflet-map";
import { useMapMarkers } from "./map/use-map-markers";
import { useFarmBoundary } from "./map/use-farm-boundary";

export function FarmMap({
  data,
  scans,
}: {
  data: FarmData;
  scans: Scan[];
}) {
  // The Raspberry Pi GPS is the location source.
  // This fallback is inside the Rodriguez offline-map coverage.
  const hasDroneGps =
    data.telemetry?.latitude != null &&
    data.telemetry?.longitude != null;

  const latitude = hasDroneGps
    ? data.telemetry!.latitude!
    : data.user.farmBoundary?.[0]?.[0] ?? 14.7408;

  const longitude = hasDroneGps
    ? data.telemetry!.longitude!
    : data.user.farmBoundary?.[0]?.[1] ?? 121.1460;

  const {
    container,
    mapRef,
    scanLayerRef,
    droneLayerRef,
    centeredRef,
    ready,
    baseMapMode,
  } = useLeafletMap(latitude, longitude);

  const { mapCardRef, isFullscreen, toggleFullscreen } =
    useFullscreen(mapRef);

  useFarmBoundary(ready, mapRef, data.user.farmBoundary);

  useMapMarkers({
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
  });

  const coordinateText = hasDroneGps
    ? `${Math.abs(latitude).toFixed(5)}° ${latitude >= 0 ? "N" : "S"}, ` +
      `${Math.abs(longitude).toFixed(5)}° ${longitude >= 0 ? "E" : "W"}`
    : "Waiting for drone GPS coordinates";

  const updateText = data.user.isDemo
    ? "Sample location"
    : hasDroneGps && data.telemetry?.updatedAt
      ? `Last update: ${new Date(
          data.telemetry.updatedAt
        ).toLocaleTimeString()}`
      : "No drone GPS fix";

  const dronePosition: [number, number] = [
    latitude,
    longitude,
  ];

  return (
    <section
      ref={mapCardRef}
      className="panel map-card"
    >
      <div className="panel-heading">
        <div className="heading-with-icon">
          <MapPin size={18} />
          <h2>Field map</h2>
        </div>

        <div className="map-heading-actions">
          <span className="badge badge-neutral">
            {data.user.isDemo
              ? "Demo route"
              : hasDroneGps
                ? "Drone GPS"
                : "Waiting for GPS"}
          </span>

          <button
            type="button"
            className="icon-button map-fullscreen-button"
            aria-label={
              isFullscreen
                ? "Exit fullscreen map"
                : "Open fullscreen map"
            }
            aria-pressed={isFullscreen}
            title={
              isFullscreen
                ? "Exit fullscreen (Esc)"
                : "View map fullscreen"
            }
            onClick={toggleFullscreen}
          >
            {isFullscreen ? (
              <Minimize2 size={20} />
            ) : (
              <Maximize2 size={20} />
            )}
          </button>
        </div>
      </div>

      <div className="map-frame">
        <div
          ref={container}
          className="leaflet-container-wrap"
        />

        {baseMapMode === "offline" && (
          <div className="map-offline" role="status">
            Offline map · Rodriguez, Rizal
          </div>
        )}

        {baseMapMode === "unavailable" && (
          <div className="map-offline" role="alert">
            Map unavailable. Check the local tile server.
          </div>
        )}

        <button
          type="button"
          className="map-locate icon-button"
          aria-label="Center map on drone"
          title="Center map on drone"
          disabled={!hasDroneGps}
          onClick={() =>
            mapRef.current?.setView(dronePosition, 18)
          }
        >
          <LocateFixed size={19} />
        </button>
      </div>

      <div className="map-legend">
        <span>
          <i className="dot-green" />
          Scanned route
        </span>
        <span>
          <i className="dot-red" />
          Disease
        </span>
        <span>
          <i className="dot-purple" />
          Pest
        </span>
      </div>

      <div className="map-coordinates">
        <MapPin size={13} />
        {coordinateText}
        <span>{updateText}</span>
      </div>
    </section>
  );
}