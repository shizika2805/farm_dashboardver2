"use client";

import { useEffect } from "react";
import { LocateFixed, RotateCcw, Undo2 } from "lucide-react";
import type { BoundaryPoint } from "@/lib/farm-setup";
import { useLeafletMap } from "./map/use-leaflet-map";

interface Props {
  points: BoundaryPoint[];
  onChange: (points: BoundaryPoint[]) => void;
}

// The map starts at the existing local tile coverage; the farmer must draw their own boundary.
export function FarmBoundaryMap({ points, onChange }: Props) {
  const { container, mapRef, ready, baseMapMode } = useLeafletMap(14.7408, 121.1460);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    function addPoint(event: { latlng: { lat: number; lng: number } }) {
      if (baseMapMode !== "unavailable" && baseMapMode !== "checking" && points.length < 100) onChange([...points, [event.latlng.lat, event.latlng.lng]]);
    }
    map.on("click", addPoint);
    return () => { map.off("click", addPoint); };
  }, [ready, mapRef, points, onChange, baseMapMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    let removed = false;
    let layer: import("leaflet").LayerGroup | undefined;
    void import("leaflet").then(L => {
      if (removed) return;
      layer = L.layerGroup().addTo(map);
      if (points.length >= 3) L.polygon(points, { color: "#236448", weight: 3, fillOpacity: 0.16 }).addTo(layer);
      else if (points.length === 2) L.polyline(points, { color: "#236448", weight: 3 }).addTo(layer);
      points.forEach(point => L.circleMarker(point, { radius: 6, color: "#fff", fillColor: "#236448", fillOpacity: 1, weight: 2 }).addTo(layer!));
    });
    return () => { removed = true; if (layer) map.removeLayer(layer); };
  }, [ready, mapRef, points]);

  function findLocation() {
    if (!navigator.geolocation) { window.alert("Location is not available. Move the map to your farm instead."); return; }
    navigator.geolocation.getCurrentPosition(
      position => mapRef.current?.setView([position.coords.latitude, position.coords.longitude], 17),
      () => window.alert("Could not get your location. Move the map to your farm instead."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  return <div className="setup-map-wrap">
    <div ref={container} className="setup-map" role="application" aria-label="Farm boundary map"/>
    {baseMapMode === "checking" && <p className="setup-map-count" role="status">Loading map…</p>}
    {baseMapMode === "unavailable" && <p className="setup-map-warning" role="status">Map tiles are unavailable. Check the offline map server or internet connection before drawing.</p>}
    <div className="setup-map-actions">
      <button className="button" type="button" onClick={findLocation}><LocateFixed size={16}/> My location</button>
      <button className="button" type="button" disabled={!ready || baseMapMode === "checking" || baseMapMode === "unavailable" || points.length >= 100} onClick={() => { const center = mapRef.current?.getCenter(); if (center) onChange([...points, [center.lat, center.lng]]); }}>Add map center</button>
      <button className="button" type="button" onClick={() => onChange(points.slice(0, -1))} disabled={!points.length}><Undo2 size={16}/> Undo</button>
      <button className="button" type="button" onClick={() => onChange([])} disabled={!points.length}><RotateCcw size={16}/> Clear</button>
    </div>
    <p className="setup-map-count" aria-live="polite">{points.length} boundary point{points.length === 1 ? "" : "s"} added · Add at least 3</p>
  </div>;
}
