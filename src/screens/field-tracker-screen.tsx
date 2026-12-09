"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, List, Map as MapIcon, MapPin } from "lucide-react";
import type { LayerGroup, Map as LeafletMap } from "leaflet";
import { CROPS, STATUS_COLORS, STATUS_LABELS, cropName, type CropFilter, type FarmData, type HealthStatus, type Scan } from "@/lib/types";
import { statusNames, type DashboardLanguage } from "@/components/dashboard/dashboard-copy";
import { loadLeaflet } from "@/components/map/load-leaflet";

const TRACKER_STATUSES: HealthStatus[] = ["healthy", "wilting", "disease", "pest"];

function conditionLabels(language: DashboardLanguage): Record<HealthStatus, string> {
  return language === "fil"
    ? { healthy: "Malusog", wilting: "Nalalanta", disease: "Posibleng Sakit", pest: "Posibleng Peste", unknown: "Hindi Tiyak" }
    : { healthy: "Healthy", wilting: "Wilting", disease: "Possible Disease", pest: "Possible Pest", unknown: "Unknown" };
}

interface FarmOption {
  id: string;
  name: string;
}

interface Props {
  data: FarmData;
  language: DashboardLanguage;
  onSelectFarm?: (farmId: string) => void;
  focusedScanId?: string | null;
  onClearFocus?: () => void;
}

export function FieldTrackerScreen({ data, language, onSelectFarm, focusedScanId, onClearFocus }: Props) {
  const [viewMode, setViewMode] = useState<"map" | "list">("map");
  const [cropFilter, setCropFilter] = useState<CropFilter>("all");
  const [conditionFilter, setConditionFilter] = useState<HealthStatus | "all">("all");
  const [dateFilter, setDateFilter] = useState("");
  const [selectedScan, setSelectedScan] = useState<Scan | null>(null);
  const [farms, setFarms] = useState<FarmOption[]>([{ id: data.user.farmId, name: data.user.farmName }]);
  const [mapOffline, setMapOffline] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerLayerRef = useRef<LayerGroup | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/farms")
      .then(res => (res.ok ? res.json() : null))
      .then((json: { farms?: FarmOption[] } | null) => {
        if (active && json?.farms?.length) {
          setFarms(json.farms);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [data.user.farmId]);

  const filteredScans = useMemo(() => {
    return data.scans.filter(scan => {
      if (cropFilter !== "all" && scan.crop !== cropFilter) return false;
      if (conditionFilter !== "all" && scan.status !== conditionFilter) return false;
      if (dateFilter && !scan.capturedAt.startsWith(dateFilter)) return false;
      return true;
    });
  }, [data.scans, cropFilter, conditionFilter, dateFilter]);

  const gpsScans = useMemo(
    () => filteredScans.filter(scan => scan.latitude !== null && scan.longitude !== null),
    [filteredScans]
  );

  const attentionScans = useMemo(
    () => filteredScans.filter(scan => scan.status === "wilting" || scan.status === "disease" || scan.status === "pest"),
    [filteredScans]
  );

  useEffect(() => {
    if (!focusedScanId) return;
    const match = data.scans.find(s => s.id === focusedScanId);
    if (match) {
      setSelectedScan(match);
      setViewMode("map");
    }
    onClearFocus?.();
  }, [focusedScanId, data.scans, onClearFocus]);

  useEffect(() => {
    if (viewMode !== "map" || !mapContainerRef.current) return;
    let alive = true;

    async function initMap() {
      const { L } = await loadLeaflet();
      if (!alive || !mapContainerRef.current) return;

      if (!mapRef.current) {
        const firstGps = gpsScans[0];
        const center: [number, number] = firstGps
          ? [firstGps.latitude!, firstGps.longitude!]
          : [14.1674, 121.2434];

        const map = L.map(mapContainerRef.current, { zoomControl: true, zoomAnimation: false, fadeAnimation: false }).setView(center, 17);
        const tiles = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 19,
        });
        tiles.on("tileerror", () => setMapOffline(true));
        tiles.on("load", () => setMapOffline(false));
        tiles.addTo(map);
        markerLayerRef.current = L.layerGroup().addTo(map);
        mapRef.current = map;
      }

      const layer = markerLayerRef.current;
      const map = mapRef.current;
      if (!layer || !map) return;

      layer.clearLayers();
      const bounds: [number, number][] = [];

      gpsScans.slice(0, 200).forEach(scan => {
        const lat = scan.latitude!;
        const lng = scan.longitude!;
        bounds.push([lat, lng]);

        const color = STATUS_COLORS[scan.status];
        const isFocused = selectedScan?.id === scan.id;
        const isAttention = scan.status === "wilting" || scan.status === "disease" || scan.status === "pest";

        const marker = L.circleMarker([lat, lng], {
          radius: isFocused ? 11 : isAttention ? 8 : 6,
          fillColor: color,
          color: isFocused ? "#111827" : "#ffffff",
          weight: isFocused ? 4 : isAttention ? 3 : 2,
          fillOpacity: 0.95,
        });

        marker.on("click", () => setSelectedScan(scan));
        marker.bindTooltip(`${cropName(scan.crop)} · ${conditionLabels(language)[scan.status]}`);
        marker.addTo(layer);
      });

      if (selectedScan && selectedScan.latitude !== null && selectedScan.longitude !== null) {
        map.setView([selectedScan.latitude, selectedScan.longitude], 18, { animate: false });
      } else if (bounds.length > 0) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 18, animate: false });
      }
    }

    void initMap();

    return () => {
      alive = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerLayerRef.current = null;
      }
    };
  }, [viewMode, gpsScans, selectedScan]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <section
        className="panel"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          padding: "14px 18px",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
          <select
            className="plain-select"
            aria-label="Filter by farm"
            value={data.user.farmId}
            onChange={e => onSelectFarm?.(e.target.value)}
          >
            {farms.map(farm => (
              <option key={farm.id} value={farm.id}>
                {farm.name}
              </option>
            ))}
          </select>

          <select
            className="plain-select"
            aria-label="Filter by crop"
            value={cropFilter}
            onChange={e => setCropFilter(e.target.value as CropFilter)}
          >
            <option value="all">All crops</option>
            {CROPS.map(c => (
              <option key={c.id} value={c.id}>
                {c.local} ({c.name})
              </option>
            ))}
          </select>

          <select
            className="plain-select"
            aria-label="Filter by condition"
            value={conditionFilter}
            onChange={e => setConditionFilter(e.target.value as HealthStatus | "all")}
          >
            <option value="all">All conditions</option>
            {TRACKER_STATUSES.map(status => (
              <option key={status} value={status}>
                {conditionLabels(language)[status]}
              </option>
            ))}
          </select>

          <input
            type="date"
            className="plain-select"
            aria-label="Filter by monitoring date"
            value={dateFilter}
            onChange={e => setDateFilter(e.target.value)}
          />
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className={`button button-compact ${viewMode === "map" ? "button-primary" : ""}`}
            onClick={() => setViewMode("map")}
          >
            <MapIcon size={15} />
            Map
          </button>
          <button
            type="button"
            className={`button button-compact ${viewMode === "list" ? "button-primary" : ""}`}
            onClick={() => setViewMode("list")}
          >
            <List size={15} />
            List
          </button>
        </div>
      </section>

      <section
        className="panel"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          padding: "12px 18px",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
          {TRACKER_STATUSES.map(status => (
            <span key={status} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600 }}>
              <i style={{ width: 10, height: 10, borderRadius: "50%", background: STATUS_COLORS[status], display: "inline-block" }} />
              {conditionLabels(language)[status]}
            </span>
          ))}
        </div>

        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, color: "var(--warn)" }}>
          <AlertTriangle size={15} />
          <span>Needs attention: {attentionScans.length}</span>
        </div>
      </section>

      {viewMode === "map" ? (
        <section className="panel map-card" style={{ paddingBottom: 16 }}>
          <div className="map-frame" style={{ height: 420, marginTop: 16 }}>
            <div ref={mapContainerRef} className="leaflet-container-wrap" />
            {mapOffline && (
              <div className="map-offline" role="alert">
                Map tiles unavailable. Recorded GPS markers are still shown.
              </div>
            )}
          </div>
          <div className="map-coordinates" style={{ paddingTop: 12, paddingBottom: 4 }}>
            <MapPin size={14} />
            <span>
              Showing {gpsScans.length} recorded GPS observation{gpsScans.length === 1 ? "" : "s"}
              {filteredScans.length > gpsScans.length
                ? ` (${filteredScans.length - gpsScans.length} without GPS coordinates not plotted)`
                : ""}
            </span>
          </div>
        </section>
      ) : (
        <section className="panel" style={{ padding: "8px 0" }}>
          {!filteredScans.length ? (
            <p style={{ padding: 24, textAlign: "center", color: "var(--muted)" }}>
              No recorded observations match your filters.
            </p>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Crop</th>
                    <th>Condition</th>
                    <th>Confidence</th>
                    <th>GPS Coordinates</th>
                    <th>Recorded</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredScans.slice(0, 100).map(scan => {
                    const isAttention = scan.status === "wilting" || scan.status === "disease" || scan.status === "pest";
                    return (
                      <tr
                        key={scan.id}
                        onClick={() => setSelectedScan(scan)}
                        style={{
                          cursor: "pointer",
                          background: isAttention ? "rgba(234, 179, 8, 0.05)" : undefined,
                        }}
                      >
                        <td>
                          <strong>{cropName(scan.crop)}</strong>
                        </td>
                        <td>
                          <span className="classification">
                            <i style={{ background: STATUS_COLORS[scan.status] }} />
                            {conditionLabels(language)[scan.status]}
                          </span>
                        </td>
                        <td>{Math.round(scan.confidence)}%</td>
                        <td>
                          {scan.latitude !== null && scan.longitude !== null
                            ? `${scan.latitude.toFixed(5)}, ${scan.longitude.toFixed(5)}`
                            : "No GPS data"}
                        </td>
                        <td>
                          {new Date(scan.capturedAt).toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td onClick={e => e.stopPropagation()}>
                          {scan.latitude !== null && scan.longitude !== null && (
                            <button
                              type="button"
                              className="button button-compact"
                              onClick={() => {
                                setSelectedScan(scan);
                                setViewMode("map");
                              }}
                            >
                              <MapPin size={13} />
                              View on Map
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {selectedScan && (
        <section className="panel" style={{ padding: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h2 style={{ fontSize: 17, fontWeight: 700 }}>
              Observation Details · {cropName(selectedScan.crop)}
            </h2>
            <div style={{ display: "flex", gap: 8 }}>
              {selectedScan.latitude !== null && selectedScan.longitude !== null && viewMode === "list" && (
                <button
                  type="button"
                  className="button button-compact button-primary"
                  onClick={() => setViewMode("map")}
                >
                  <MapPin size={14} />
                  View on Map
                </button>
              )}
              <button type="button" className="button button-compact" onClick={() => setSelectedScan(null)}>
                Close
              </button>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
            {selectedScan.captureId && (
              <img
                src={`/api/captures/${selectedScan.captureId}`}
                alt={`${cropName(selectedScan.crop)} capture`}
                style={{ width: 220, height: 150, objectFit: "cover", borderRadius: 10, border: "1px solid var(--line)" }}
              />
            )}
            <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "10px 24px", flex: 1 }}>
              <div>
                <dt style={{ fontSize: 12, color: "var(--muted)" }}>Crop</dt>
                <dd style={{ fontWeight: 600 }}>{cropName(selectedScan.crop)}</dd>
              </div>
              <div>
                <dt style={{ fontSize: 12, color: "var(--muted)" }}>Classification</dt>
                <dd style={{ fontWeight: 600, color: STATUS_COLORS[selectedScan.status] }}>
                  {conditionLabels(language)[selectedScan.status]}
                  {selectedScan.disease ? ` (${selectedScan.disease})` : ""}
                </dd>
              </div>
              <div>
                <dt style={{ fontSize: 12, color: "var(--muted)" }}>Confidence</dt>
                <dd style={{ fontWeight: 600 }}>{Math.round(selectedScan.confidence)}%</dd>
              </div>
              <div>
                <dt style={{ fontSize: 12, color: "var(--muted)" }}>Date & Time</dt>
                <dd style={{ fontWeight: 600 }}>
                  {new Date(selectedScan.capturedAt).toLocaleString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </dd>
              </div>
              <div>
                <dt style={{ fontSize: 12, color: "var(--muted)" }}>GPS Coordinates</dt>
                <dd style={{ fontWeight: 600 }}>
                  {selectedScan.latitude !== null && selectedScan.longitude !== null
                    ? `Lat ${selectedScan.latitude.toFixed(6)}, Lng ${selectedScan.longitude.toFixed(6)}`
                    : "No GPS coordinates recorded"}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      )}
    </div>
  );
}
